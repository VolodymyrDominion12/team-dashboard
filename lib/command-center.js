/**
 * Shared project command execution for the Team UI and agent tools. One active
 * run is allowed per resolved workspace path; output and cancellation follow
 * the ctx.shell contract without changing the profile's shell policy.
 */

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { loadCommandsConfig } from './commands-config.js'
import { loadMakefileTargets } from './makefile.js'

export const MAX_STDOUT_BYTES = 128 * 1024
export const DEFAULT_MAKE_TARGET_TIMEOUT_MS = 120000

/** @param {number} status @param {string} message */
export class CommandCenterError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'CommandCenterError'
    this.status = status
  }
}

/**
 * @param {unknown} output
 * @returns {{ text: string, truncated: boolean, spillPath?: string }}
 */
function outputView(output) {
  const value = output !== null && typeof output === 'object' ? output : {}
  return {
    text: typeof value.text === 'string' ? value.text : '',
    truncated: value.truncated === true,
    ...(typeof value.spillPath === 'string' ? { spillPath: value.spillPath } : {}),
  }
}

/**
 * @param {unknown} error
 * @returns {string}
 */
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * @param {any} active
 */
function activeView(active) {
  return {
    kind: active.kind,
    ...(active.id === undefined ? {} : { id: active.id }),
    ...(active.target === undefined ? {} : { target: active.target }),
    label: active.label,
    command: active.command,
    startedAt: active.startedAt,
    timeoutMs: active.timeoutMs,
  }
}

/**
 * @param {{
 *   getShell?: () => any
 * }} options
 */
export function createCommandCenter(options = {}) {
  const getShell = typeof options.getShell === 'function' ? options.getShell : () => undefined
  /** @type {Map<string, any>} */
  const activeRuns = new Map()

  /**
   * @param {string} directory
   * @returns {Promise<string>}
   */
  async function projectKey(directory) {
    const resolved = path.resolve(directory)
    try {
      return await fs.realpath(resolved)
    } catch {
      return resolved
    }
  }

  /**
   * @param {any} descriptor
   * @param {any} active
   * @param {any} spec
   * @param {{ noResult?: boolean, status?: string, aborted?: boolean, stopped?: boolean }} [options]
   */
  function resultSummary(descriptor, active, spec, options = {}) {
    if (options.noResult === true) {
      return {
        ok: false,
        status: options.status ?? 'stopped',
        kind: descriptor.kind,
        ...(descriptor.id === undefined ? {} : { id: descriptor.id }),
        ...(descriptor.target === undefined ? {} : { target: descriptor.target }),
        label: descriptor.label,
        command: descriptor.command,
        exitCode: null,
        signal: null,
        timedOut: false,
        aborted: options.aborted !== false,
        stopped: options.stopped === true,
        durationMs: Date.now() - active.startedAt,
        timeoutMs: spec.timeoutMs,
        stdout: { text: '', truncated: false },
        stderr: { text: '', truncated: false },
        sandbox: null,
      }
    }
    const status = active.stopped
      ? 'stopped'
      : spec.result.timedOut
        ? 'timed-out'
        : spec.result.aborted
          ? 'aborted'
          : spec.result.exitCode === 0
            ? 'passed'
            : 'failed'
    return {
      ok: status === 'passed',
      status,
      kind: descriptor.kind,
      ...(descriptor.id === undefined ? {} : { id: descriptor.id }),
      ...(descriptor.target === undefined ? {} : { target: descriptor.target }),
      label: descriptor.label,
      command: descriptor.command,
      exitCode: spec.result.exitCode,
      signal: spec.result.signal,
      timedOut: spec.result.timedOut,
      aborted: spec.result.aborted,
      stopped: active.stopped,
      durationMs: Date.now() - active.startedAt,
      timeoutMs: spec.timeoutMs,
      stdout: outputView(spec.result.stdout),
      stderr: outputView(spec.result.stderr),
      sandbox: spec.result.sandbox ?? null,
    }
  }

  /**
   * @param {any} descriptor
   * @param {string} directory
   * @param {AbortSignal | undefined} signal
   */
  async function executeDescriptor(descriptor, directory, signal) {
    const shell = getShell()
    if (shell === undefined || shell === null) {
      throw new CommandCenterError(503, 'Shell execution is unavailable in this profile.')
    }
    const key = await projectKey(directory)
    if (activeRuns.has(key)) {
      throw new CommandCenterError(409, 'Another project command is already running in this workspace.')
    }
    const controller = new AbortController()
    let externalAbort
    if (signal !== undefined) {
      externalAbort = () => controller.abort(signal.reason)
      if (signal.aborted) controller.abort(signal.reason)
      else signal.addEventListener('abort', externalAbort, { once: true })
    }
    let spec
    let active
    try {
      spec = shell.resolve({
        command: descriptor.command,
        workdir: key,
        timeoutMs: descriptor.timeoutMs,
        onExpiry: 'kill',
        stdoutMaxBytes: MAX_STDOUT_BYTES,
        signal: controller.signal,
      })
      active = {
        kind: descriptor.kind,
        ...(descriptor.id === undefined ? {} : { id: descriptor.id }),
        ...(descriptor.target === undefined ? {} : { target: descriptor.target }),
        label: descriptor.label,
        command: descriptor.command,
        timeoutMs: spec.timeoutMs,
        startedAt: Date.now(),
        controller,
        execution: null,
        stopped: false,
      }
      activeRuns.set(key, active)
      let execution
      try {
        execution = await shell.execute(spec)
        active.execution = execution
        const result = await execution.result()
        return resultSummary(descriptor, active, { result, timeoutMs: spec.timeoutMs })
      } catch (error) {
        if (active.stopped) {
          return resultSummary(descriptor, active, spec, {
            noResult: true,
            status: 'stopped',
            aborted: true,
            stopped: true,
          })
        }
        if (controller.signal.aborted) {
          return resultSummary(descriptor, active, spec, {
            noResult: true,
            status: 'aborted',
            aborted: true,
            stopped: false,
          })
        }
        throw new CommandCenterError(500, `Command infrastructure failure: ${errorMessage(error)}`)
      }
    } catch (error) {
      if (error instanceof CommandCenterError) throw error
      throw new CommandCenterError(500, `Cannot start command: ${errorMessage(error)}`)
    } finally {
      if (signal !== undefined && externalAbort !== undefined) signal.removeEventListener('abort', externalAbort)
      if (active !== undefined && activeRuns.get(key) === active) activeRuns.delete(key)
    }
  }

  return {
    /**
     * @param {string} directory
     */
    async list(directory) {
      const [commandsConfig, makefile] = await Promise.all([
        loadCommandsConfig(directory),
        loadMakefileTargets(directory),
      ])
      const key = await projectKey(directory)
      const active = activeRuns.get(key)
      const shell = getShell()
      return {
        commandsConfig: {
          state: commandsConfig.state,
          filePath: commandsConfig.filePath,
          errors: commandsConfig.errors,
        },
        commands: commandsConfig.config?.commands ?? [],
        makefile: {
          state: makefile.state,
          filePath: makefile.filePath,
          errors: makefile.errors,
          truncated: makefile.truncated,
        },
        makeTargets: makefile.targets,
        active: active === undefined ? null : activeView(active),
        shellAvailable: shell !== undefined && shell !== null,
      }
    },

    /**
     * @param {{ directory: string, id: string, signal?: AbortSignal }} request
     */
    async runConfigured(request) {
      const loaded = await loadCommandsConfig(request.directory)
      if (loaded.state === 'invalid') {
        throw new CommandCenterError(400, `Invalid ${loaded.filePath}: ${loaded.errors.join('; ')}`)
      }
      if (loaded.state === 'missing') {
        throw new CommandCenterError(404, `No command config at ${loaded.filePath}`)
      }
      const command = (loaded.config?.commands ?? []).find(item => item.id === request.id)
      if (command === undefined) {
        throw new CommandCenterError(404, `Unknown project command "${request.id}"`)
      }
      return await executeDescriptor({
        kind: 'command',
        id: command.id,
        label: command.label,
        command: command.command,
        timeoutMs: command.timeoutMs,
      }, request.directory, request.signal)
    },

    /**
     * @param {{ directory: string, target: string, signal?: AbortSignal }} request
     */
    async runMakeTarget(request) {
      const loaded = await loadMakefileTargets(request.directory)
      if (loaded.state === 'invalid') {
        throw new CommandCenterError(400, `Invalid Makefile at ${loaded.filePath}: ${loaded.errors.join('; ')}`)
      }
      const target = loaded.targets.find(item => item.target === request.target)
      if (target === undefined) {
        throw new CommandCenterError(404, `Unknown Make target "${request.target}"`)
      }
      return await executeDescriptor({
        kind: 'make',
        target: target.target,
        label: `make ${target.target}`,
        command: `make --no-print-directory ${target.target}`,
        timeoutMs: DEFAULT_MAKE_TARGET_TIMEOUT_MS,
      }, request.directory, request.signal)
    },

    /**
     * @param {string} directory
     * @param {{ waitMs?: number }} [options]
     * @returns {Promise<boolean>}
     */
    async stop(directory, options = {}) {
      const key = await projectKey(directory)
      let active = activeRuns.get(key)
      const waitMs = typeof options.waitMs === 'number' && options.waitMs > 0
        ? Math.min(options.waitMs, 5000)
        : 0
      if (active === undefined && waitMs > 0) {
        const deadline = Date.now() + waitMs
        while (active === undefined && Date.now() < deadline) {
          await new Promise(resolve => setTimeout(resolve, 25))
          active = activeRuns.get(key)
        }
      }
      if (active === undefined) return false
      active.stopped = true
      try {
        active.controller.abort()
      } catch {
        // An abort signal listener may throw; the run still settles below.
      }
      if (active.execution !== null && typeof active.execution?.kill === 'function') {
        try {
          active.execution.kill()
        } catch {
          // The result path still reports the stopped state.
        }
      }
      return true
    },

    dispose() {
      for (const active of activeRuns.values()) {
        active.stopped = true
        try {
          active.controller.abort()
        } catch {
          // Best effort while the plugin context tears down.
        }
        try {
          active.execution?.kill()
        } catch {
          // Best effort while the plugin context tears down.
        }
      }
      activeRuns.clear()
    },
  }
}
