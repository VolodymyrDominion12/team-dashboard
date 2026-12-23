/**
 * Background Pipeline role runner: enforces concurrency limits (at most 3
 * active runs and 1 active author per workspace), runs roles through the
 * existing model-fallback chain, records bounded logs under tasks/<KEY>-team/runs/,
 * and writes tasks/<KEY>-team/research.md when a research run completes.
 */

import { promises as fs } from 'node:fs'
import path from 'node:path'
import {
  MAX_RUN_NOTE_CHARS,
  buildTaskRolePrompt,
  ensureDirInside,
  listTaskAttachments,
  readTextFileSafe,
  validateTicket,
  writeFileAtomicInside,
} from './intake.js'

export const MAX_CONCURRENT_RUNS_PER_WORKSPACE = 3
export const MAX_AUTHORS_PER_WORKSPACE = 1
export const MAX_RECENT_RUNS = 20
export const MAX_RUN_ERROR_CHARS = 500
export const MAX_RUN_LOG_BYTES = 256 * 1024
export const VALID_PIPELINE_ACTIONS = ['research', 'author', 'role']

/**
 * @param {number} status
 * @param {string} message
 */
export class PipelineRunError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'PipelineRunError'
    this.status = status
  }
}

/**
 * @param {string} value
 * @param {number} maxBytes
 * @returns {string}
 */
function clipUtf8(value, maxBytes) {
  const text = String(value ?? '')
  const buffer = Buffer.from(text, 'utf8')
  if (buffer.length <= maxBytes) return text
  return `${buffer.subarray(0, Math.max(0, maxBytes - 3)).toString('utf8')}...`
}

/**
 * @param {string} value
 * @returns {string}
 */
function truncateError(value) {
  const text = String(value ?? '')
  return text.length <= MAX_RUN_ERROR_CHARS ? text : `${text.slice(0, MAX_RUN_ERROR_CHARS - 1)}…`
}

/**
 * @param {any} entry
 */
function toSummary(entry) {
  return {
    id: entry.id,
    ticket: entry.ticket,
    action: entry.action,
    role: entry.role,
    status: entry.status,
    startedAt: entry.startedAt,
    ...(entry.finishedAt === undefined ? {} : { finishedAt: entry.finishedAt }),
    ...(entry.durationMs === undefined ? {} : { durationMs: entry.durationMs }),
    ...(entry.model === undefined ? {} : { model: entry.model }),
    ...(entry.attempts === undefined ? {} : { attempts: entry.attempts }),
    ...(entry.logPath === undefined ? {} : { logPath: entry.logPath }),
    ...(entry.researchPath === undefined ? {} : { researchPath: entry.researchPath }),
    ...(entry.error === undefined ? {} : { error: entry.error }),
  }
}

/**
 * @param {string} directory
 * @returns {Promise<string>}
 */
async function canonicalDir(directory) {
  if (typeof directory !== 'string' || directory.trim() === '') {
    throw new PipelineRunError(400, 'workspace directory is required')
  }
  try {
    return await fs.realpath(path.resolve(directory))
  } catch (error) {
    throw new PipelineRunError(404, `Cannot resolve workspace: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * @param {{
 *   resolveRole: (directory: string, action: 'research' | 'author' | 'role', requestedRole: string) => Promise<{ roleName: string }>,
 *   executeRole: (params: {
 *     directory: string,
 *     roleName: string,
 *     prompt: string,
 *     label: string,
 *     signal: AbortSignal,
 *   }) => Promise<{ ok: boolean, output: string, model?: string, attempts?: any[], error?: string }>,
 *   now?: () => number,
 * }} deps
 */
export function createPipelineRunner(deps) {
  const now = deps.now ?? (() => Date.now())
  /** @type {Map<string, { active: Map<string, any>, recent: any[] }>} */
  const workspaces = new Map()
  let sequence = 0

  function bucketFor(key) {
    let bucket = workspaces.get(key)
    if (bucket === undefined) {
      bucket = { active: new Map(), recent: [] }
      workspaces.set(key, bucket)
    }
    return bucket
  }

  /**
   * @param {string} directory
   */
  async function list(directory) {
    const key = await canonicalDir(directory)
    const bucket = workspaces.get(key)
    return {
      active: bucket === undefined ? [] : [...bucket.active.values()].map(toSummary),
      recent: bucket === undefined ? [] : bucket.recent.map(toSummary),
      limits: {
        maxConcurrent: MAX_CONCURRENT_RUNS_PER_WORKSPACE,
        maxAuthors: MAX_AUTHORS_PER_WORKSPACE,
      },
    }
  }

  /**
   * @param {{
   *   directory: string,
   *   ticket: string,
   *   action: string,
   *   role?: string,
   *   note?: string,
   * }} request
   */
  async function start(request) {
    const key = await canonicalDir(request.directory)
    const ticket = validateTicket(request.ticket)
    const action = typeof request.action === 'string' ? request.action.trim() : ''
    if (!VALID_PIPELINE_ACTIONS.includes(action)) {
      throw new PipelineRunError(400, `action must be one of: ${VALID_PIPELINE_ACTIONS.join(', ')}`)
    }
    const requestedRole = typeof request.role === 'string' ? request.role.trim() : ''
    const note = request.note === undefined ? '' : (typeof request.note === 'string' ? request.note.trim() : '')
    if (note.length > MAX_RUN_NOTE_CHARS) {
      throw new PipelineRunError(400, `note must be at most ${MAX_RUN_NOTE_CHARS} characters`)
    }
    if (note.includes('\0')) throw new PipelineRunError(400, 'note must not contain NUL bytes')

    const inputText = await readTextFileSafe(key, `tasks/${ticket}-team/input.md`)
    if (inputText === null) {
      throw new PipelineRunError(404, `Task ${ticket} input.md was not found`)
    }
    const researchText = await readTextFileSafe(key, `tasks/${ticket}-team/research.md`)
    const attachments = await listTaskAttachments(key, ticket)
    const resolved = await deps.resolveRole(key, /** @type {'research' | 'author' | 'role'} */ (action), requestedRole)

    const bucket = bucketFor(key)
    if (bucket.active.size >= MAX_CONCURRENT_RUNS_PER_WORKSPACE) {
      throw new PipelineRunError(409, `At most ${MAX_CONCURRENT_RUNS_PER_WORKSPACE} concurrent runs are allowed`)
    }
    for (const running of bucket.active.values()) {
      if (action === 'author' && running.action === 'author') {
        throw new PipelineRunError(409, `An author run is already active (${running.ticket})`)
      }
      if (running.ticket === ticket && running.action === action) {
        throw new PipelineRunError(409, `Action "${action}" is already running for ${ticket}`)
      }
    }

    sequence += 1
    const startedAtMs = now()
    const runId = `run-${startedAtMs}-${sequence}`
    const controller = new AbortController()
    const entry = {
      id: runId,
      ticket,
      action,
      role: resolved.roleName,
      status: 'running',
      startedAt: new Date(startedAtMs).toISOString(),
      controller,
      stoppedByOwner: false,
      promise: undefined,
    }
    bucket.active.set(runId, entry)

    const prompt = buildTaskRolePrompt({
      action: /** @type {'research' | 'author' | 'role'} */ (action),
      ticket,
      inputText,
      researchText,
      attachments,
      note,
    })

    entry.promise = (async () => {
      let result = null
      let caughtError = null
      try {
        result = await deps.executeRole({
          directory: key,
          roleName: resolved.roleName,
          prompt,
          label: `${ticket}:${action}`,
          signal: controller.signal,
        })
      } catch (error) {
        caughtError = error instanceof Error ? error.message : String(error)
      }
      const finishedAtMs = now()
      const durationMs = Math.max(0, finishedAtMs - startedAtMs)
      const stopped = entry.stoppedByOwner
      const ok = !stopped && caughtError === null && result !== null && result.ok === true
      const status = stopped ? 'stopped' : (ok ? 'completed' : 'failed')
      const errorText = stopped
        ? undefined
        : (caughtError ?? (result && result.ok !== true ? result.error : undefined))
      const outputText = result && typeof result.output === 'string' ? result.output.trim() : ''

      let logPath
      try {
        const { realRoot, realDir } = await ensureDirInside(key, `tasks/${ticket}-team/runs`)
        const logFileName = `${runId}-${action}.md`
        const logHeader = [
          `# Run ${runId}`,
          `- Ticket: ${ticket}`,
          `- Action: ${action}`,
          `- Role: ${resolved.roleName}`,
          `- Status: ${status}`,
          `- Duration: ${durationMs} ms`,
          ...(result?.model ? [`- Model: ${result.model}`] : []),
          ...(errorText ? [`- Error: ${truncateError(errorText)}`] : []),
          '',
          '## Output',
          '',
          outputText === '' ? '(no output)' : outputText,
          '',
        ].join('\n')
        await writeFileAtomicInside(realRoot, realDir, logFileName, clipUtf8(logHeader, MAX_RUN_LOG_BYTES))
        logPath = `tasks/${ticket}-team/runs/${logFileName}`
      } catch {
        // Logging failures must not strand the active slot.
      }

      let researchPath
      let researchWriteError
      if (ok && action === 'research' && outputText !== '') {
        try {
          const { realRoot, realDir } = await ensureDirInside(key, `tasks/${ticket}-team`)
          await writeFileAtomicInside(realRoot, realDir, 'research.md', `${outputText}\n`)
          researchPath = `tasks/${ticket}-team/research.md`
        } catch (error) {
          researchWriteError = `Failed to write research.md: ${error instanceof Error ? error.message : String(error)}`
        }
      }

      const finalError = errorText ?? researchWriteError
      const finalStatus = stopped ? 'stopped' : (ok && researchWriteError === undefined ? 'completed' : 'failed')
      const finalEntry = {
        id: runId,
        ticket,
        action,
        role: resolved.roleName,
        status: finalStatus,
        startedAt: entry.startedAt,
        finishedAt: new Date(finishedAtMs).toISOString(),
        durationMs,
        ...(result?.model ? { model: result.model } : {}),
        ...(Array.isArray(result?.attempts) ? { attempts: result.attempts } : {}),
        ...(logPath ? { logPath } : {}),
        ...(researchPath ? { researchPath } : {}),
        ...(finalError ? { error: truncateError(finalError) } : {}),
      }
      bucket.active.delete(runId)
      bucket.recent.unshift(finalEntry)
      if (bucket.recent.length > MAX_RECENT_RUNS) bucket.recent.length = MAX_RECENT_RUNS
    })()

    return { ok: true, run: toSummary(entry) }
  }

  /**
   * @param {string} directory
   * @param {string} runId
   */
  async function stop(directory, runId) {
    const key = await canonicalDir(directory)
    const id = typeof runId === 'string' ? runId.trim() : ''
    if (id === '') throw new PipelineRunError(400, 'runId is required')
    const bucket = workspaces.get(key)
    const entry = bucket?.active.get(id)
    if (entry === undefined) return { ok: true, stopped: false }
    entry.stoppedByOwner = true
    entry.controller.abort()
    return { ok: true, stopped: true }
  }

  function dispose() {
    for (const bucket of workspaces.values()) {
      for (const entry of bucket.active.values()) {
        entry.stoppedByOwner = true
        entry.controller.abort()
      }
    }
  }

  return { list, start, stop, dispose }
}
