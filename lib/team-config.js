/**
 * Project team configuration: a deliberately small YAML subset plus the
 * model-route policy used by the Host plugin and the Team page.
 *
 * The file lives at `<workspace>/.dsh/team.yml`. Supported YAML: block
 * mappings, quoted or plain scalars, flow arrays and flow maps. Sequences,
 * anchors, tags, multiline scalars and multi-document streams are rejected
 * with a line-numbered error.
 */

import { promises as fs } from 'node:fs'
import path from 'node:path'

export const TEAM_CONFIG_RELATIVE_PATH = '.dsh/team.yml'
export const MAX_CONFIG_BYTES = 256 * 1024
export const MAX_PROMPT_BYTES = 128 * 1024
export const ROLE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/

const TOP_LEVEL_FIELDS_V1 = new Set(['version', 'defaultRole', 'roles'])
const TOP_LEVEL_FIELDS_V2 = new Set(['version', 'defaultRole', 'roles', 'specs'])
const ROLE_FIELDS_V1 = new Set(['description', 'prompt', 'model'])
const ROLE_FIELDS_V2 = new Set(['description', 'prompt', 'model', 'models'])
const SPECS_FIELDS = new Set(['roots'])
const MODEL_FIELDS = new Set(['provider', 'model', 'reasoningEffort'])
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
export const DEFAULT_SPEC_ROOTS = ['specs']

/** A user-facing configuration error. */
export class TeamConfigError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message)
    this.name = 'TeamConfigError'
  }
}

/**
 * @param {number} line
 * @param {string} message
 * @returns {never}
 */
function fail(line, message) {
  throw new TeamConfigError(`.dsh/team.yml line ${line}: ${message}`)
}

/**
 * Remove a YAML comment outside quoted strings.
 * @param {string} line
 * @returns {string}
 */
function stripComment(line) {
  let quote = null
  let escaped = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (quote === '"') {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') quote = null
      continue
    }
    if (quote === "'") {
      if (ch === "'") {
        if (line[i + 1] === "'") i += 1
        else quote = null
      }
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i)
  }
  return line
}

/**
 * Parse one scalar (quoted or plain).
 * @param {string} raw
 * @param {number} line
 * @returns {string}
 */
function parseScalar(raw, line) {
  const text = raw.trim()
  if (text === '') return ''
  if (text.startsWith('"')) {
    let out = ''
    let i = 1
    let closed = false
    while (i < text.length) {
      const ch = text[i]
      if (ch === '\\') {
        const next = text[i + 1]
        if (next === undefined) break
        const escapes = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', '"': '"', '\\': '\\', '/': '/' }
        if (next === 'u') {
          const hex = text.slice(i + 2, i + 6)
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail(line, 'invalid unicode escape in a double-quoted string')
          out += String.fromCharCode(parseInt(hex, 16))
          i += 6
          continue
        }
        if (!(next in escapes)) fail(line, `unsupported escape "\\${next}" in a double-quoted string`)
        out += escapes[next]
        i += 2
        continue
      }
      if (ch === '"') {
        closed = true
        i += 1
        break
      }
      out += ch
      i += 1
    }
    if (!closed) fail(line, 'unterminated double-quoted string')
    if (text.slice(i).trim() !== '') fail(line, 'unexpected characters after quoted string')
    return out
  }
  if (text.startsWith("'")) {
    let out = ''
    let i = 1
    let closed = false
    while (i < text.length) {
      const ch = text[i]
      if (ch === "'") {
        if (text[i + 1] === "'") {
          out += "'"
          i += 2
          continue
        }
        closed = true
        i += 1
        break
      }
      out += ch
      i += 1
    }
    if (!closed) fail(line, 'unterminated single-quoted string')
    if (text.slice(i).trim() !== '') fail(line, 'unexpected characters after quoted string')
    return out
  }
  if (/^[|>&*!]/.test(text) || text === '-' || text.startsWith('- ')) {
    fail(line, 'unsupported YAML feature; use a plain scalar, quoted string, or flow collection')
  }
  return text
}

/**
 * Parse a flow value (array, map, or scalar) occupying the whole string.
 * @param {string} text
 * @param {number} line
 * @returns {unknown}
 */
function parseFlowValue(text, line) {
  let pos = 0
  const length = text.length
  const skipSpace = () => {
    while (pos < length && /\s/.test(text[pos])) pos += 1
  }
  const parseValue = () => {
    skipSpace()
    if (pos >= length) fail(line, 'missing value')
    const ch = text[pos]
    if (ch === '[') {
      pos += 1
      const items = []
      skipSpace()
      if (text[pos] === ']') {
        pos += 1
        return items
      }
      while (pos < length) {
        items.push(parseValue())
        skipSpace()
        if (text[pos] === ',') {
          pos += 1
          skipSpace()
          if (text[pos] === ']') fail(line, 'trailing comma in a flow array')
          continue
        }
        if (text[pos] === ']') {
          pos += 1
          return items
        }
        fail(line, 'expected "," or "]" in a flow array')
      }
      fail(line, 'unterminated flow array')
    }
    if (ch === '{') {
      pos += 1
      const map = {}
      skipSpace()
      if (text[pos] === '}') {
        pos += 1
        return map
      }
      while (pos < length) {
        skipSpace()
        const keyStart = pos
        let quote = null
        while (pos < length) {
          const c = text[pos]
          if (quote !== null) {
            if (c === quote) quote = null
            pos += 1
            continue
          }
          if (c === '"' || c === "'") {
            quote = c
            pos += 1
            continue
          }
          if (c === ':') break
          if (c === ',' || c === '}' || c === ']') fail(line, 'expected ":" in a flow map')
          pos += 1
        }
        if (text[pos] !== ':') fail(line, 'expected ":" in a flow map')
        const key = parseScalar(text.slice(keyStart, pos), line)
        if (key === '') fail(line, 'empty key in a flow map')
        if (UNSAFE_KEYS.has(key)) fail(line, `invalid key "${key}" in a flow map`)
        if (Object.hasOwn(map, key)) fail(line, `duplicate key "${key}" in a flow map`)
        pos += 1
        map[key] = parseValue()
        skipSpace()
        if (text[pos] === ',') {
          pos += 1
          skipSpace()
          if (text[pos] === '}') fail(line, 'trailing comma in a flow map')
          continue
        }
        if (text[pos] === '}') {
          pos += 1
          return map
        }
        fail(line, 'expected "," or "}" in a flow map')
      }
      fail(line, 'unterminated flow map')
    }
    const start = pos
    if (text[pos] === '"' || text[pos] === "'") {
      const quote = text[pos]
      pos += 1
      let escaped = false
      while (pos < length) {
        const c = text[pos]
        if (quote === '"') {
          if (escaped) escaped = false
          else if (c === '\\') escaped = true
          else if (c === '"') {
            pos += 1
            break
          }
          pos += 1
        } else if (c === "'") {
          if (text[pos + 1] === "'") pos += 2
          else {
            pos += 1
            break
          }
        } else {
          pos += 1
        }
      }
      return parseScalar(text.slice(start, pos), line)
    }
    while (pos < length && !',]}'.includes(text[pos])) pos += 1
    return parseScalar(text.slice(start, pos), line)
  }
  const value = parseValue()
  skipSpace()
  if (pos !== length) fail(line, 'unexpected characters after value')
  return value
}

/**
 * Parse the supported YAML subset into plain data.
 * @param {string} text
 * @returns {Record<string, unknown>}
 */
export function parseTeamYaml(text) {
  /** @type {{ indent: number, content: string, line: number }[]} */
  const lines = []
  text.split(/\r?\n/).forEach((raw, index) => {
    const lineNo = index + 1
    const stripped = stripComment(raw)
    if (stripped.trim() === '') return
    const leading = /^[ \t]*/.exec(stripped)?.[0] ?? ''
    if (leading.includes('\t')) fail(lineNo, 'tabs are not allowed for indentation')
    const content = stripped.slice(leading.length).trimEnd()
    if (content === '---' || content === '...') return
    lines.push({ indent: leading.length, content, line: lineNo })
  })
  if (lines.length === 0) throw new TeamConfigError('.dsh/team.yml: file is empty')
  if (lines[0].indent !== 0) fail(lines[0].line, 'top-level keys must not be indented')

  const parseBlock = (start, indent) => {
    const map = {}
    let i = start
    while (i < lines.length) {
      const { indent: lineIndent, content, line: lineNo } = lines[i]
      if (lineIndent < indent) break
      if (lineIndent > indent) fail(lineNo, 'unexpected indentation')
      const colon = content.indexOf(':')
      if (colon < 1) fail(lineNo, 'expected "key: value"')
      const key = content.slice(0, colon).trim()
      if (key === '') fail(lineNo, 'empty key')
      if (UNSAFE_KEYS.has(key)) fail(lineNo, `invalid key "${key}"`)
      if (Object.hasOwn(map, key)) fail(lineNo, `duplicate key "${key}"`)
      const rest = content.slice(colon + 1).trim()
      i += 1
      if (rest === '') {
        if (i < lines.length && lines[i].indent > indent) {
          const childIndent = lines[i].indent
          const [child, next] = parseBlock(i, childIndent)
          map[key] = child
          i = next
        } else {
          map[key] = null
        }
      } else {
        map[key] = parseFlowValue(rest, lineNo)
        if (i < lines.length && lines[i].indent > indent) {
          fail(lines[i].line, 'unexpected indentation after an inline value')
        }
      }
    }
    return [map, i]
  }

  const [root, next] = parseBlock(0, 0)
  if (next !== lines.length) fail(lines[next]?.line ?? 1, 'unexpected content')
  return root
}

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
 * @returns {string}
 */
function normalizeProjectPath(value, label) {
  if (typeof value !== 'string') throw new TeamConfigError(`${label} must be a string`)
  const trimmed = value.trim()
  if (trimmed === '') throw new TeamConfigError(`${label} must not be empty`)
  if (trimmed.includes('\0')) throw new TeamConfigError(`${label} must not contain NUL`)
  if (path.isAbsolute(trimmed)) throw new TeamConfigError(`${label} "${trimmed}" must be relative to the project root`)
  const normalized = path.normalize(trimmed)
  if (normalized === '..' || normalized.startsWith(`..${path.sep}`)) {
    throw new TeamConfigError(`${label} "${trimmed}" must stay inside the project`)
  }
  return trimmed
}

/**
 * Validate an ordered role model list (primary first, then fallbacks).
 * @param {unknown} rawModels
 * @param {string} context
 * @returns {{ provider: string, model: string, reasoningEffort?: string }[]}
 */
export function normalizeRoleModels(rawModels, context = 'role') {
  if (!Array.isArray(rawModels)) throw new TeamConfigError(`${context}: "models" must be a list`)
  return rawModels.map((rawModel, index) => {
    const where = `${context}: model ${index + 1}`
    if (!isMapping(rawModel)) throw new TeamConfigError(`${where} must be a mapping`)
    for (const key of Object.keys(rawModel)) {
      if (!MODEL_FIELDS.has(key)) throw new TeamConfigError(`${where} has unknown field "${key}"`)
    }
    const { provider, model: modelId, reasoningEffort } = rawModel
    if (typeof provider !== 'string' || provider.trim() === '') {
      throw new TeamConfigError(`${where} requires a non-empty "provider"`)
    }
    if (typeof modelId !== 'string' || modelId.trim() === '') {
      throw new TeamConfigError(`${where} requires a non-empty "model"`)
    }
    if (reasoningEffort !== undefined && reasoningEffort !== null
      && (typeof reasoningEffort !== 'string' || reasoningEffort.trim() === '')) {
      throw new TeamConfigError(`${where} has a non-string "reasoningEffort"`)
    }
    return {
      provider: provider.trim(),
      model: modelId.trim(),
      ...(typeof reasoningEffort === 'string' && reasoningEffort.trim() !== ''
        ? { reasoningEffort: reasoningEffort.trim() }
        : {}),
    }
  })
}

/**
 * Validate the parsed document and return the normalized team configuration.
 * @param {unknown} raw
 * @returns {{ version: 1 | 2, defaultRole: string | null, specs: { roots: string[] }, roles: Record<string, {
 *   name: string, description?: string, prompt: string,
 *   models: { provider: string, model: string, reasoningEffort?: string }[]
 * }> }}
 */
export function normalizeTeamConfig(raw) {
  if (!isMapping(raw)) throw new TeamConfigError('team.yml must be a mapping at the top level')
  const version = String(raw.version)
  if (version !== '1' && version !== '2') {
    throw new TeamConfigError('team.yml requires version: 1 or 2')
  }
  const topFields = version === '2' ? TOP_LEVEL_FIELDS_V2 : TOP_LEVEL_FIELDS_V1
  for (const key of Object.keys(raw)) {
    if (!topFields.has(key)) throw new TeamConfigError(`unknown top-level field "${key}"`)
  }
  let specsRoots = [...DEFAULT_SPEC_ROOTS]
  if (version === '2' && raw.specs !== undefined) {
    if (!isMapping(raw.specs)) throw new TeamConfigError('team.yml "specs" must be a mapping')
    for (const key of Object.keys(raw.specs)) {
      if (!SPECS_FIELDS.has(key)) throw new TeamConfigError(`specs has unknown field "${key}"`)
    }
    if (raw.specs.roots !== undefined) {
      if (!Array.isArray(raw.specs.roots)) {
        throw new TeamConfigError('team.yml "specs.roots" must be a list of folders')
      }
      specsRoots = []
      const seen = new Set()
      for (const entry of raw.specs.roots) {
        const normalized = normalizeProjectPath(entry, 'specs.roots entry')
        const posix = path.posix.normalize(normalized.replaceAll('\\', '/')).replace(/\/+$/g, '')
        if (posix === '' || posix === '.') {
          throw new TeamConfigError('specs.roots entry must name a subdirectory inside the project')
        }
        if (!seen.has(normalized)) {
          seen.add(normalized)
          specsRoots.push(normalized)
        }
      }
    }
  }
  if (!isMapping(raw.roles)) throw new TeamConfigError('team.yml requires a "roles" mapping')
  const roleKeys = Object.keys(raw.roles)
  if (roleKeys.length === 0) throw new TeamConfigError('team.yml must define at least one role')
  const roles = {}
  for (const roleName of roleKeys) {
    if (!ROLE_NAME_PATTERN.test(roleName) || UNSAFE_KEYS.has(roleName)) {
      throw new TeamConfigError(`invalid role name "${roleName}"; use letters, digits, "_" or "-" and start with a letter or digit`)
    }
    const roleRaw = raw.roles[roleName]
    if (!isMapping(roleRaw)) throw new TeamConfigError(`role "${roleName}" must be a mapping`)
    const roleFields = version === '2' ? ROLE_FIELDS_V2 : ROLE_FIELDS_V1
    for (const key of Object.keys(roleRaw)) {
      if (!roleFields.has(key)) throw new TeamConfigError(`role "${roleName}" has unknown field "${key}"`)
    }
    if (typeof roleRaw.prompt !== 'string') throw new TeamConfigError(`role "${roleName}" requires a string "prompt" path`)
    const prompt = normalizeProjectPath(roleRaw.prompt, 'prompt path')
    if (roleRaw.description !== undefined && roleRaw.description !== null && typeof roleRaw.description !== 'string') {
      throw new TeamConfigError(`role "${roleName}" has a non-string "description"`)
    }
    const description = typeof roleRaw.description === 'string' && roleRaw.description.trim() !== ''
      ? roleRaw.description.trim()
      : undefined
    if (roleRaw.model !== undefined && roleRaw.models !== undefined) {
      throw new TeamConfigError(`role "${roleName}" cannot set both "model" and "models"`)
    }
    let models = []
    if (roleRaw.models !== undefined) {
      models = normalizeRoleModels(roleRaw.models, `role "${roleName}"`)
    } else if (roleRaw.model !== undefined) {
      models = normalizeRoleModels([roleRaw.model], `role "${roleName}" model`)
    }
    roles[roleName] = {
      name: roleName,
      ...(description === undefined ? {} : { description }),
      prompt,
      models,
    }
  }
  let defaultRole = null
  if (raw.defaultRole !== undefined && raw.defaultRole !== null) {
    if (typeof raw.defaultRole !== 'string' || raw.defaultRole.trim() === '') {
      throw new TeamConfigError('defaultRole must be a non-empty role name')
    }
    defaultRole = raw.defaultRole.trim()
    if (!Object.hasOwn(roles, defaultRole)) {
      throw new TeamConfigError(`defaultRole "${defaultRole}" is not defined in roles`)
    }
  }
  return { version: Number(version), defaultRole, specs: { roots: specsRoots }, roles }
}

/**
 * @param {string} value
 * @returns {string}
 */
function yamlString(value) {
  return JSON.stringify(value)
}

/**
 * @param {{ provider: string, model: string, reasoningEffort?: string }} model
 * @returns {string}
 */
function yamlModelEntry(model) {
  const fields = [
    `provider: ${yamlString(model.provider)}`,
    `model: ${yamlString(model.model)}`,
  ]
  if (model.reasoningEffort !== undefined) fields.push(`reasoningEffort: ${yamlString(model.reasoningEffort)}`)
  return `{ ${fields.join(', ')} }`
}

/**
 * Serialize a normalized team config into the supported YAML subset. The
 * output is canonical and comments from the original file are not preserved.
 * @param {ReturnType<typeof normalizeTeamConfig>} config
 * @returns {string}
 */
export function serializeTeamConfig(config) {
  const lines = ['version: 2']
  if (config.defaultRole !== null && config.defaultRole !== undefined) {
    lines.push(`defaultRole: ${yamlString(config.defaultRole)}`)
  }
  const roots = config.specs?.roots ?? []
  lines.push('specs:')
  lines.push(`  roots: [${roots.map(yamlString).join(', ')}]`)
  lines.push('roles:')
  for (const role of Object.values(config.roles)) {
    lines.push(`  ${role.name}:`)
    if (role.description !== undefined) lines.push(`    description: ${yamlString(role.description)}`)
    lines.push(`    prompt: ${yamlString(role.prompt)}`)
    if (Array.isArray(role.models) && role.models.length > 0) {
      lines.push(`    models: [${role.models.map(yamlModelEntry).join(', ')}]`)
    }
    lines.push('')
  }
  return `${lines.join('\n').trimEnd()}\n`
}

/**
 * Atomically write a normalized config to `<root>/.dsh/team.yml`.
 * @param {string} rootDir
 * @param {ReturnType<typeof normalizeTeamConfig>} config
 * @returns {Promise<string>} the written config path
 */
export async function writeTeamConfig(rootDir, config) {
  if (typeof rootDir !== 'string' || rootDir.trim() === '') {
    throw new TeamConfigError('workspace directory is required')
  }
  const root = path.resolve(rootDir)
  const filePath = path.join(root, TEAM_CONFIG_RELATIVE_PATH)
  const text = serializeTeamConfig(config)
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`
  try {
    await fs.writeFile(tempPath, text, 'utf8')
    await fs.rename(tempPath, filePath)
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => {})
    throw new TeamConfigError(`Cannot write ${filePath}: ${error.message ?? String(error)}`)
  }
  return filePath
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
 * Read and validate a project's team config. Filesystem problems are returned
 * as an invalid state instead of throwing so a page can render them.
 * @param {string} rootDir
 * @returns {Promise<{
 *   state: 'ok' | 'missing' | 'invalid',
 *   filePath: string,
 *   config: ReturnType<typeof normalizeTeamConfig> | null,
 *   errors: string[]
 * }>}
 */
export async function loadTeamConfig(rootDir) {
  if (typeof rootDir !== 'string' || rootDir.trim() === '') {
    throw new TeamConfigError('workspace directory is required')
  }
  const root = path.resolve(rootDir)
  const filePath = path.join(root, TEAM_CONFIG_RELATIVE_PATH)
  let stat
  try {
    stat = await fs.stat(filePath)
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return { state: 'missing', filePath, config: null, errors: [] }
    }
    return { state: 'invalid', filePath, config: null, errors: [`Cannot read ${filePath}: ${error.message ?? String(error)}`] }
  }
  if (!stat.isFile()) {
    return { state: 'invalid', filePath, config: null, errors: [`${filePath} is not a regular file`] }
  }
  if (stat.size > MAX_CONFIG_BYTES) {
    return { state: 'invalid', filePath, config: null, errors: [`${filePath} is larger than ${MAX_CONFIG_BYTES} bytes`] }
  }
  try {
    const realRoot = await fs.realpath(root)
    const realFile = await fs.realpath(filePath)
    if (!isInside(realRoot, realFile)) {
      return { state: 'invalid', filePath, config: null, errors: [`${filePath} must stay inside the project`] }
    }
    const text = await fs.readFile(realFile, 'utf8')
    const config = normalizeTeamConfig(parseTeamYaml(text))
    return { state: 'ok', filePath, config, errors: [] }
  } catch (error) {
    const message = error instanceof TeamConfigError ? error.message : `Cannot read ${filePath}: ${error.message ?? String(error)}`
    return { state: 'invalid', filePath, config: null, errors: [message] }
  }
}

/**
 * Read a role prompt while enforcing workspace containment, file type and size.
 * @param {string} rootDir
 * @param {string} promptRel
 * @returns {Promise<string>}
 */
export async function readRolePrompt(rootDir, promptRel) {
  const root = path.resolve(rootDir)
  const target = path.resolve(root, promptRel)
  if (!isInside(root, target)) {
    throw new TeamConfigError(`Prompt path "${promptRel}" must stay inside the project`)
  }
  let realRoot
  let realTarget
  try {
    realRoot = await fs.realpath(root)
    realTarget = await fs.realpath(target)
  } catch (error) {
    if (error && error.code === 'ENOENT') throw new TeamConfigError(`Prompt file not found: ${promptRel}`)
    throw new TeamConfigError(`Cannot open prompt file ${promptRel}: ${error.message ?? String(error)}`)
  }
  if (!isInside(realRoot, realTarget)) {
    throw new TeamConfigError(`Prompt path "${promptRel}" resolves outside the project`)
  }
  let stat
  try {
    stat = await fs.stat(realTarget)
  } catch (error) {
    throw new TeamConfigError(`Cannot stat prompt file ${promptRel}: ${error.message ?? String(error)}`)
  }
  if (!stat.isFile()) throw new TeamConfigError(`Prompt path is not a regular file: ${promptRel}`)
  if (stat.size > MAX_PROMPT_BYTES) {
    throw new TeamConfigError(`Prompt file ${promptRel} is larger than ${MAX_PROMPT_BYTES} bytes`)
  }
  try {
    const text = await fs.readFile(realTarget, 'utf8')
    if (text.includes('\0')) throw new TeamConfigError(`Prompt file ${promptRel} is not a text file`)
    return text
  } catch (error) {
    if (error instanceof TeamConfigError) throw error
    throw new TeamConfigError(`Cannot read prompt file ${promptRel}: ${error.message ?? String(error)}`)
  }
}

/**
 * @param {{ provider: string, model: string, reasoningEffort?: string }} route
 * @returns {string}
 */
export function formatModelRoute(route) {
  const effort = route.reasoningEffort === undefined ? '' : `, effort ${route.reasoningEffort}`
  return `${route.provider}/${route.model}${effort}`
}

/**
 * Render the project's roles for the model-facing team_roles tool.
 * @param {{ version: 1 | 2, defaultRole: string | null, specs: { roots: string[] }, roles: Record<string, any> }} config
 * @param {{ provider: string, model: string } | undefined} defaultRoute
 * @param {string | undefined} filePath
 * @returns {string}
 */
export function formatRoleList(config, defaultRoute, filePath) {
  const suffix = config.defaultRole === null ? '' : ` (default: ${config.defaultRole})`
  const lines = [`Team roles${filePath === undefined ? '' : ` from ${filePath}`}${suffix}`]
  for (const role of Object.values(config.roles)) {
    const models = Array.isArray(role.models) ? role.models : []
    const model = models.length > 0
      ? models.map(formatModelRoute).join(' -> ')
      : defaultRoute !== undefined
        ? `${formatModelRoute(defaultRoute)} (default subagent route)`
        : 'inherit parent model'
    const description = role.description === undefined ? '' : ` — ${role.description}`
    lines.push(`- ${role.name}${description}: models ${model}; prompt ${role.prompt}`)
  }
  return lines.join('\n')
}

/**
 * Describe the configured model chain of one role for the project page.
 * `allowed: null` means subagent model selection is disabled/absent, so the
 * role's explicit route works only when it matches the parent session's route
 * at spawn time.
 * @param {{ name: string, models: { provider: string, model: string, reasoningEffort?: string }[] }} role
 * @param {{
 *   allowedRoutes: readonly { provider: string, model: string }[] | undefined,
 *   defaultRoute: { provider: string, model: string } | undefined
 * }} policy
 * @returns {{
 *   kind: 'role' | 'default' | 'parent',
 *   provider?: string,
 *   model?: string,
 *   reasoningEffort?: string,
 *   allowed?: boolean | null
 * }[]}
 */
export function describeRoleModels(role, policy) {
  if (Array.isArray(role.models) && role.models.length > 0) {
    return role.models.map(model => ({
      kind: 'role',
      provider: model.provider,
      model: model.model,
      ...(model.reasoningEffort === undefined ? {} : { reasoningEffort: model.reasoningEffort }),
      allowed: policy.allowedRoutes === undefined
        ? null
        : policy.allowedRoutes.some(route => route.provider === model.provider && route.model === model.model),
    }))
  }
  if (policy.defaultRoute !== undefined) {
    return [{ kind: 'default', provider: policy.defaultRoute.provider, model: policy.defaultRoute.model }]
  }
  return [{ kind: 'parent' }]
}

/**
 * Build the project page's per-role details: prompt readability and effective
 * model. Prompt failures are reported per role instead of failing the request.
 * @param {string} rootDir
 * @param {{ roles: Record<string, any> }} config
 * @param {{
 *   allowedRoutes: readonly { provider: string, model: string }[] | undefined,
 *   defaultRoute: { provider: string, model: string } | undefined
 * }} policy
 * @returns {Promise<Record<string, {
 *   promptOk: boolean,
 *   promptError?: string,
 *   models: ReturnType<typeof describeRoleModels>
 * }>>}
 */
export async function describeProjectRoles(rootDir, config, policy) {
  const entries = await Promise.all(Object.values(config.roles).map(async role => {
    let promptOk = true
    let promptError
    try {
      await readRolePrompt(rootDir, role.prompt)
    } catch (error) {
      promptOk = false
      promptError = error instanceof Error ? error.message : String(error)
    }
    return [role.name, {
      promptOk,
      ...(promptError === undefined ? {} : { promptError }),
      models: describeRoleModels(role, policy),
    }]
  }))
  return Object.fromEntries(entries)
}

/**
 * Plan the ordered model routes a role may use. Configured routes are filtered
 * by the DSH policy; skipped routes carry the reason so callers can explain it.
 * `allowedRoutes === undefined` means the model-selectable delegation setting
 * is disabled or absent: then only the parent's current route is allowed.
 * @param {{ name: string, models: { provider: string, model: string, reasoningEffort?: string }[] }} role
 * @param {{
 *   allowedRoutes: readonly { provider: string, model: string }[] | undefined,
 *   defaultRoute: { provider: string, model: string } | undefined,
 *   parentSelection: { provider?: string, model?: string } | undefined
 * }} policy
 * @returns {{
 *   candidates: { source: 'role' | 'default' | 'parent', agentOptions?: { provider: string, model: string, reasoningEffort?: string } }[],
 *   skipped: { model: { provider: string, model: string, reasoningEffort?: string }, reason: 'not-allowed' | 'model-selection-disabled' }[]
 * }}
 */
export function planRoleRoutes(role, policy) {
  const { allowedRoutes, defaultRoute, parentSelection } = policy
  const models = Array.isArray(role.models) ? role.models : []
  if (models.length === 0) {
    if (defaultRoute !== undefined) {
      return {
        candidates: [{ source: 'default', agentOptions: { provider: defaultRoute.provider, model: defaultRoute.model } }],
        skipped: [],
      }
    }
    return { candidates: [{ source: 'parent' }], skipped: [] }
  }
  const candidates = []
  const skipped = []
  for (const wanted of models) {
    if (allowedRoutes !== undefined) {
      const allowed = allowedRoutes.some(route => route.provider === wanted.provider && route.model === wanted.model)
      if (!allowed) {
        skipped.push({ model: wanted, reason: 'not-allowed' })
        continue
      }
    } else if (
      parentSelection === undefined
      || parentSelection.provider !== wanted.provider
      || parentSelection.model !== wanted.model
    ) {
      skipped.push({ model: wanted, reason: 'model-selection-disabled' })
      continue
    }
    candidates.push({
      source: 'role',
      agentOptions: {
        provider: wanted.provider,
        model: wanted.model,
        ...(wanted.reasoningEffort === undefined ? {} : { reasoningEffort: wanted.reasoningEffort }),
      },
    })
  }
  return { candidates, skipped }
}

/**
 * Build the initial prompt for a role child.
 * @param {string} roleName
 * @param {string} instruction
 * @param {string} task
 * @returns {string}
 */
export function buildRolePrompt(roleName, instruction, task) {
  return `# Role: ${roleName}\n\n${instruction.trim()}\n\n---\n\n# Task\n\n${task}`
}
