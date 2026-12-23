/**
 * Read-only Makefile target discovery for the Team command panel. Only public
 * targets with a `## description` are surfaced; discovery never invokes make.
 */

import { promises as fs } from 'node:fs'
import path from 'node:path'

export const MAX_MAKEFILE_BYTES = 256 * 1024
export const MAX_MAKE_TARGETS = 200
const MAKEFILE_CANDIDATES = ['GNUmakefile', 'makefile', 'Makefile']
const TARGET_LINE = /^([A-Za-z0-9][A-Za-z0-9_.-]*):(.*)$/

/**
 * Extract public described targets from Makefile text.
 * @param {string} text
 * @returns {{ targets: { target: string, description: string }[], truncated: boolean }}
 */
export function parseMakefileTargets(text) {
  const targets = []
  const seen = new Set()
  let truncated = false
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  for (const line of lines) {
    const match = TARGET_LINE.exec(line)
    if (match === null) continue
    const rest = match[2]
    if (rest.startsWith('=')) continue
    const marker = rest.indexOf('##')
    if (marker === -1) continue
    const description = rest.slice(marker + 2).trim()
    if (description === '') continue
    const target = match[1]
    if (seen.has(target)) continue
    if (targets.length >= MAX_MAKE_TARGETS) {
      truncated = true
      continue
    }
    seen.add(target)
    targets.push({ target, description })
  }
  return { targets, truncated }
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
 * Locate and parse the project's first makefile candidate. Filesystem problems
 * become an invalid state instead of rejecting so the page can show them.
 * @param {string} rootDir
 * @returns {Promise<{
 *   state: 'ok' | 'missing' | 'invalid',
 *   filePath: string | null,
 *   targets: { target: string, description: string }[],
 *   truncated: boolean,
 *   errors: string[]
 * }>}
 */
export async function loadMakefileTargets(rootDir) {
  if (typeof rootDir !== 'string' || rootDir.trim() === '') {
    throw new Error('workspace directory is required')
  }
  const root = path.resolve(rootDir)
  for (const name of MAKEFILE_CANDIDATES) {
    const filePath = path.join(root, name)
    let stat
    try {
      stat = await fs.stat(filePath)
    } catch (error) {
      if (error && error.code === 'ENOENT') continue
      return {
        state: 'invalid',
        filePath,
        targets: [],
        truncated: false,
        errors: [`Cannot read ${filePath}: ${error.message ?? String(error)}`],
      }
    }
    if (!stat.isFile()) {
      return { state: 'invalid', filePath, targets: [], truncated: false, errors: [`${filePath} is not a regular file`] }
    }
    if (stat.size > MAX_MAKEFILE_BYTES) {
      return {
        state: 'invalid',
        filePath,
        targets: [],
        truncated: false,
        errors: [`${filePath} is larger than ${MAX_MAKEFILE_BYTES} bytes`],
      }
    }
    try {
      const realRoot = await fs.realpath(root)
      const realFile = await fs.realpath(filePath)
      if (!isInside(realRoot, realFile)) {
        return {
          state: 'invalid',
          filePath,
          targets: [],
          truncated: false,
          errors: [`${filePath} must stay inside the project`],
        }
      }
      const text = await fs.readFile(realFile, 'utf8')
      const parsed = parseMakefileTargets(text)
      return { state: 'ok', filePath, targets: parsed.targets, truncated: parsed.truncated, errors: [] }
    } catch (error) {
      return {
        state: 'invalid',
        filePath,
        targets: [],
        truncated: false,
        errors: [`Cannot read ${filePath}: ${error.message ?? String(error)}`],
      }
    }
  }
  return { state: 'missing', filePath: null, targets: [], truncated: false, errors: [] }
}
