/**
 * Discover spec-driven-development specifications inside configured project
 * folders without pulling any YAML dependency into the plugin.
 */

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { parseTeamYaml } from './team-config.js'

const MAX_SCAN_DEPTH = 4
const MAX_SCAN_DIRS = 2000
const MAX_SPECS = 200
const SPEC_HEAD_BYTES = 64 * 1024
const TASKS_HEAD_BYTES = 512 * 1024
const EXCLUDED_DIRS = new Set(['node_modules', '_tools', 'templates', 'adr', '__pycache__'])
const EXCLUDED_FILES = new Set([
  'readme.md',
  'index.md',
  'constitution.md',
  'agents.md',
  'claude.md',
  'gemini.md',
  'plan.md',
  'tasks.md',
  'spec.md',
])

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
 * @param {string} realRoot
 * @param {string} target
 * @returns {Promise<string | null>}
 */
async function safeRealPath(realRoot, target) {
  try {
    const real = await fs.realpath(target)
    return isInside(realRoot, real) ? real : null
  } catch {
    return null
  }
}

/**
 * @param {string} filePath
 * @param {number} bytes
 * @returns {Promise<string>}
 */
async function readHead(filePath, bytes) {
  const handle = await fs.open(filePath, 'r')
  try {
    const buffer = Buffer.alloc(bytes)
    const { bytesRead } = await handle.read(buffer, 0, bytes, 0)
    return buffer.subarray(0, bytesRead).toString('utf8')
  } finally {
    await handle.close()
  }
}

/**
 * @param {string} text
 * @returns {Record<string, unknown> | null}
 */
function readFrontMatter(text) {
  const withoutBom = text.replace(/^\uFEFF/, '')
  const lines = withoutBom.split(/\r?\n/)
  if (lines[0]?.trim() !== '---') return null
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---')
  if (end < 0) return null
  try {
    const parsed = parseTeamYaml(lines.slice(1, end).join('\n'))
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

/**
 * @param {Record<string, unknown> | null} front
 * @param {string} key
 * @returns {string | undefined}
 */
function frontString(front, key) {
  const value = front?.[key]
  if (typeof value === 'string' && value.trim() !== '') return value.trim()
  if (typeof value === 'number') return String(value)
  return undefined
}

/**
 * @param {string} text
 * @returns {string | undefined}
 */
function firstHeading(text) {
  const match = /^[ \t]*#[ \t]+(.+?)[ \t]*$/m.exec(text.replace(/^\uFEFF/, ''))
  return match?.[1]?.trim()
}

/**
 * @param {string} text
 * @returns {{ done: number, total: number }}
 */
function taskProgress(text) {
  let done = 0
  let total = 0
  const re = /^[ \t]*-\s*\[([ xX~])\]/gm
  for (const match of text.matchAll(re)) {
    total += 1
    if (match[1] === 'x' || match[1] === 'X') done += 1
  }
  return { done, total }
}

/**
 * @param {string} rootDir
 * @param {string[]} roots
 * @returns {Promise<{
 *   roots: string[],
 *   specs: { id: string, title: string, status: string | null, category: string | null,
 *     path: string, kind: 'spec' | 'file', tasks: { done: number, total: number } | null }[],
 *   errors: string[]
 * }>}
 */
export async function scanSpecs(rootDir, roots) {
  if (typeof rootDir !== 'string' || rootDir.trim() === '') {
    throw new Error('workspace directory is required')
  }
  const root = path.resolve(rootDir)
  let realRoot
  try {
    realRoot = await fs.realpath(root)
  } catch (error) {
    throw new Error(`Cannot resolve workspace: ${error.message ?? String(error)}`)
  }
  const errors = []
  const specs = []
  const seen = new Set()
  let directoriesVisited = 0
  let directoryLimitReached = false
  let truncated = false

  /**
   * @param {string} dirPath
   * @param {string} relativeDir
   * @param {number} depth
   */
  const walk = async (dirPath, relativeDir, depth) => {
    if (depth > MAX_SCAN_DEPTH) return
    if (directoryLimitReached) return
    if (directoriesVisited >= MAX_SCAN_DIRS) {
      directoryLimitReached = true
      return
    }
    directoriesVisited += 1
    let entries
    try {
      entries = await fs.readdir(dirPath, { withFileTypes: true })
    } catch (error) {
      errors.push(`Cannot read ${relativeDir || '.'}: ${error.message ?? String(error)}`)
      return
    }
    const safeEntries = []
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      const relative = relativeDir === '' ? entry.name : `${relativeDir}/${entry.name}`
      const absolute = path.join(dirPath, entry.name)
      if (entry.isDirectory() || entry.isSymbolicLink()) {
        if (entry.isDirectory() && EXCLUDED_DIRS.has(entry.name)) continue
        if (entry.isDirectory() && entry.name.startsWith('_')) continue
        if (entry.isDirectory()) {
          safeEntries.push({ entry, absolute, relative, dir: true })
        } else if (entry.isSymbolicLink()) {
          const real = await safeRealPath(realRoot, absolute)
          if (real === null) continue
          const stat = await fs.stat(real).catch(() => null)
          if (stat?.isDirectory() && !EXCLUDED_DIRS.has(entry.name) && !entry.name.startsWith('_')) {
            safeEntries.push({ entry: { ...entry, isDirectory: () => true, isFile: () => false }, absolute: real, relative, dir: true })
          } else if (stat?.isFile()) {
            safeEntries.push({ entry: { ...entry, isDirectory: () => false, isFile: () => true }, absolute: real, relative, dir: false })
          }
        }
        continue
      }
      if (entry.isFile()) {
        safeEntries.push({ entry, absolute, relative, dir: false })
      }
    }

    const specFile = safeEntries.find(item => item.dir === false && item.entry.name === 'spec.md')
    if (specFile !== undefined) {
      const real = await safeRealPath(realRoot, specFile.absolute)
      if (real !== null) {
        let head = ''
        try {
          head = await readHead(real, SPEC_HEAD_BYTES)
        } catch (error) {
          errors.push(`Cannot read ${specFile.relative}: ${error.message ?? String(error)}`)
        }
        const front = readFrontMatter(head)
        const dirName = path.basename(dirPath)
        const id = frontString(front, 'id') ?? dirName
        const title = frontString(front, 'title') ?? firstHeading(head) ?? id
        const status = frontString(front, 'status') ?? null
        const category = frontString(front, 'category') ?? null
        const ticket = frontString(front, 'ticket') ?? null
        const risk = frontString(front, 'risk') ?? null
        const relativePath = specFile.relative.replaceAll(path.sep, '/')
        if (!seen.has(relativePath) && specs.length >= MAX_SPECS) truncated = true
        if (!seen.has(relativePath) && specs.length < MAX_SPECS) {
          seen.add(relativePath)
          let tasks = null
          const tasksFile = safeEntries.find(item => item.dir === false && item.entry.name === 'tasks.md')
          if (tasksFile !== undefined) {
            const tasksReal = await safeRealPath(realRoot, tasksFile.absolute)
            if (tasksReal !== null) {
              try {
                tasks = taskProgress(await readHead(tasksReal, TASKS_HEAD_BYTES))
              } catch (error) {
                errors.push(`Cannot read ${tasksFile.relative}: ${error.message ?? String(error)}`)
              }
            }
          }
          specs.push({ id, title, status, category, ticket, risk, path: relativePath, kind: 'spec', tasks })
        }
      }
    }

    for (const item of safeEntries) {
      if (item.dir) {
        await walk(item.absolute, item.relative, depth + 1)
        continue
      }
      if (!item.entry.name.toLowerCase().endsWith('.md')) continue
      if (specFile !== undefined) continue
      const lower = item.entry.name.toLowerCase()
      if (EXCLUDED_FILES.has(lower) || lower.startsWith('_')) continue
      const real = await safeRealPath(realRoot, item.absolute)
      if (real === null) continue
      let head
      try {
        head = await readHead(real, SPEC_HEAD_BYTES)
      } catch (error) {
        errors.push(`Cannot read ${item.relative}: ${error.message ?? String(error)}`)
        continue
      }
      const front = readFrontMatter(head)
      if (front === null) continue
      if (frontString(front, 'status') === undefined && frontString(front, 'id') === undefined
        && frontString(front, 'slug') === undefined) continue
      const relativePath = item.relative.replaceAll(path.sep, '/')
      if (seen.has(relativePath)) continue
      if (specs.length >= MAX_SPECS) {
        truncated = true
        continue
      }
      seen.add(relativePath)
      const stem = item.entry.name.slice(0, -3)
      const id = frontString(front, 'id') ?? frontString(front, 'slug') ?? stem
      const title = frontString(front, 'title') ?? firstHeading(head) ?? stem
      specs.push({
        id,
        title,
        status: frontString(front, 'status') ?? null,
        category: frontString(front, 'category') ?? null,
        ticket: frontString(front, 'ticket') ?? null,
        risk: frontString(front, 'risk') ?? null,
        path: relativePath,
        kind: 'file',
        tasks: null,
      })
    }
  }

  for (const configuredRoot of Array.isArray(roots) ? roots : []) {
    const relative = typeof configuredRoot === 'string' ? configuredRoot.trim() : ''
    if (relative === '') continue
    const target = path.resolve(root, relative)
    const real = await safeRealPath(realRoot, target)
    if (real === null) {
      errors.push(`Spec folder is missing or outside the project: ${relative}`)
      continue
    }
    const stat = await fs.stat(real).catch(() => null)
    if (stat === null || !stat.isDirectory()) {
      errors.push(`Spec folder is not a directory: ${relative}`)
      continue
    }
    await walk(real, relative.replaceAll(path.sep, '/'), 0)
  }

  if (directoryLimitReached) {
    errors.push(`Spec scan stopped after ${MAX_SCAN_DIRS} folders`)
  }
  if (truncated) {
    errors.push(`Only the first ${MAX_SPECS} specs were returned`)
  }
  specs.sort((a, b) => a.path.localeCompare(b.path))
  return { roots: Array.isArray(roots) ? [...roots] : [], specs, errors }
}
