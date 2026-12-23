/**
 * Project command catalog for the Team plugin. This is deliberately separate
 * from .dsh/team.yml so the model editor cannot drop command definitions when
 * it rewrites that file.
 */

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { TeamConfigError, parseTeamYaml } from './team-config.js'

export const COMMANDS_CONFIG_RELATIVE_PATH = '.dsh/team-commands.yml'
export const MAX_COMMANDS_CONFIG_BYTES = 128 * 1024
export const COMMAND_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/
export const COMMAND_GROUPS = ['test', 'check', 'infra']
export const DEFAULT_COMMAND_GROUP = 'check'
export const DEFAULT_COMMAND_TIMEOUT_MS = 120000
export const MIN_COMMAND_TIMEOUT_MS = 1000
export const MAX_COMMAND_TIMEOUT_MS = 3600000
export const MAX_COMMAND_LENGTH = 4096
const TOP_LEVEL_FIELDS = new Set(['version', 'commands'])
const COMMAND_FIELDS = new Set(['label', 'group', 'command', 'description', 'timeoutMs'])

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isMapping(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * @param {unknown} value
 * @param {string} label
 * @returns {number}
 */
function normalizeTimeout(value, label) {
  if (value === undefined || value === null) return DEFAULT_COMMAND_TIMEOUT_MS
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new TeamConfigError(`${label} must be an integer number of milliseconds`)
  }
  const text = String(value).trim()
  if (!/^\d+$/.test(text)) throw new TeamConfigError(`${label} must be an integer number of milliseconds`)
  const timeout = Number(text)
  if (!Number.isSafeInteger(timeout) || timeout < MIN_COMMAND_TIMEOUT_MS || timeout > MAX_COMMAND_TIMEOUT_MS) {
    throw new TeamConfigError(
      `${label} must be between ${MIN_COMMAND_TIMEOUT_MS} and ${MAX_COMMAND_TIMEOUT_MS} milliseconds`,
    )
  }
  return timeout
}

/**
 * Validate and normalize the command catalog.
 * @param {unknown} raw
 * @returns {{ version: 1, commands: {
 *   id: string, label: string, group: string, command: string, timeoutMs: number, description?: string
 * }[] }}
 */
export function normalizeCommandsConfig(raw) {
  if (!isMapping(raw)) throw new TeamConfigError('team-commands.yml must be a mapping at the top level')
  for (const key of Object.keys(raw)) {
    if (!TOP_LEVEL_FIELDS.has(key)) throw new TeamConfigError(`unknown top-level field "${key}"`)
  }
  if (String(raw.version) !== '1') throw new TeamConfigError('team-commands.yml requires version: 1')
  if (!isMapping(raw.commands)) {
    throw new TeamConfigError('team-commands.yml requires a "commands" mapping')
  }
  const ids = Object.keys(raw.commands)
  if (ids.length === 0) throw new TeamConfigError('team-commands.yml must define at least one command')
  const commands = ids.map(id => {
    const rawCommand = raw.commands[id]
    if (!COMMAND_ID_PATTERN.test(id)) {
      throw new TeamConfigError(`invalid command id "${id}"`)
    }
    if (!isMapping(rawCommand)) throw new TeamConfigError(`command "${id}" must be a mapping`)
    for (const key of Object.keys(rawCommand)) {
      if (!COMMAND_FIELDS.has(key)) throw new TeamConfigError(`command "${id}" has unknown field "${key}"`)
    }
    if (typeof rawCommand.command !== 'string') {
      throw new TeamConfigError(`command "${id}" requires a string "command"`)
    }
    const command = rawCommand.command.trim()
    if (command === '') throw new TeamConfigError(`command "${id}" must not be empty`)
    if (command.includes('\0')) throw new TeamConfigError(`command "${id}" must not contain NUL`)
    if (command.length > MAX_COMMAND_LENGTH) {
      throw new TeamConfigError(`command "${id}" is longer than ${MAX_COMMAND_LENGTH} characters`)
    }
    let label = id
    if (rawCommand.label !== undefined && rawCommand.label !== null) {
      if (typeof rawCommand.label !== 'string') {
        throw new TeamConfigError(`command "${id}" has a non-string "label"`)
      }
      const trimmed = rawCommand.label.trim()
      if (trimmed !== '') label = trimmed
    }
    let description
    if (rawCommand.description !== undefined && rawCommand.description !== null) {
      if (typeof rawCommand.description !== 'string') {
        throw new TeamConfigError(`command "${id}" has a non-string "description"`)
      }
      const trimmed = rawCommand.description.trim()
      if (trimmed !== '') description = trimmed
    }
    let group = DEFAULT_COMMAND_GROUP
    if (rawCommand.group !== undefined && rawCommand.group !== null) {
      if (typeof rawCommand.group !== 'string' || !COMMAND_GROUPS.includes(rawCommand.group.trim())) {
        throw new TeamConfigError(`command "${id}" has an invalid "group" (use test, check or infra)`)
      }
      group = rawCommand.group.trim()
    }
    const timeoutMs = normalizeTimeout(rawCommand.timeoutMs, `command "${id}" "timeoutMs"`)
    return {
      id,
      label,
      group,
      command,
      timeoutMs,
      ...(description === undefined ? {} : { description }),
    }
  })
  return { version: 1, commands }
}

/**
 * @param {string} root
 * @param {string} target
 * @returns {boolean}
 */
function isInside(root, target) {
  const rel = path.relative(root, target)
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel))
}

/**
 * Read and validate the optional project command catalog. Filesystem problems
 * become an invalid state so the page and tools can explain them.
 * @param {string} rootDir
 * @returns {Promise<{
 *   state: 'ok' | 'missing' | 'invalid',
 *   filePath: string,
 *   config: { version: 1, commands: any[] } | null,
 *   errors: string[]
 * }>}
 */
export async function loadCommandsConfig(rootDir) {
  if (typeof rootDir !== 'string' || rootDir.trim() === '') {
    throw new TeamConfigError('workspace directory is required')
  }
  const root = path.resolve(rootDir)
  const filePath = path.join(root, COMMANDS_CONFIG_RELATIVE_PATH)
  let stat
  try {
    stat = await fs.stat(filePath)
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return {
        state: 'missing',
        filePath,
        config: { version: 1, commands: [] },
        errors: [],
      }
    }
    return {
      state: 'invalid',
      filePath,
      config: null,
      errors: [`Cannot read ${filePath}: ${error.message ?? String(error)}`],
    }
  }
  if (!stat.isFile()) {
    return { state: 'invalid', filePath, config: null, errors: [`${filePath} is not a regular file`] }
  }
  if (stat.size > MAX_COMMANDS_CONFIG_BYTES) {
    return {
      state: 'invalid',
      filePath,
      config: null,
      errors: [`${filePath} is larger than ${MAX_COMMANDS_CONFIG_BYTES} bytes`],
    }
  }
  try {
    const realRoot = await fs.realpath(root)
    const realFile = await fs.realpath(filePath)
    if (!isInside(realRoot, realFile)) {
      return { state: 'invalid', filePath, config: null, errors: [`${filePath} must stay inside the project`] }
    }
    const text = await fs.readFile(realFile, 'utf8')
    let parsed
    try {
      parsed = parseTeamYaml(text)
    } catch (error) {
      const message = error instanceof Error
        ? error.message.replace(/^\.dsh\/team\.yml/, COMMANDS_CONFIG_RELATIVE_PATH)
        : String(error)
      return { state: 'invalid', filePath, config: null, errors: [message] }
    }
    return { state: 'ok', filePath, config: normalizeCommandsConfig(parsed), errors: [] }
  } catch (error) {
    const message = error instanceof TeamConfigError
      ? error.message
      : `Cannot read ${filePath}: ${error.message ?? String(error)}`
    return { state: 'invalid', filePath, config: null, errors: [message] }
  }
}
