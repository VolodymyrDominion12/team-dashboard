/**
 * Read-only task pipeline projection for the Team dashboard: spec/tasks
 * discovery, G0–G5 stage, mode/verdict parsing, next-step codes, warnings and
 * safe text previews. It never writes to the workspace.
 */

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { scanSpecs } from './spec-scan.js'

export const TICKET_PATTERN = /^[A-Z]+-\d+$/
export const MAX_PREVIEW_BYTES = 200 * 1024
export const MAX_TASK_META_BYTES = 2 * 1024 * 1024
const MODE_CATEGORY = {
  solo: 'C',
  'solo-test': 'B',
  review: 'B',
  full: 'A',
}
const VERDICT_PATTERN = /^(?:#{2,4}\s+|\*\*)Раунд\s+(\d+)[^\n]*?Вердикт:\W*([a-z-]+)/gim
const MODE_PATTERN = /\*\*Режим:\*\*\s*`([a-z-]+)`/

/** @param {number} status @param {string} message */
export class PipelineError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'PipelineError'
    this.status = status
  }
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
 * @param {string} text
 * @returns {{ round: number, verdict: string } | null}
 */
export function parseVerdict(text) {
  if (typeof text !== 'string' || text === '') return null
  VERDICT_PATTERN.lastIndex = 0
  let best = null
  let index = 0
  let match
  while ((match = VERDICT_PATTERN.exec(text)) !== null) {
    const round = Number(match[1])
    const verdict = match[2].toLowerCase()
    if (best === null || round > best.round || (round === best.round && index >= best.index)) {
      best = { round, verdict, index }
    }
    index += 1
  }
  return best === null ? null : { round: best.round, verdict: best.verdict }
}

/**
 * @param {string} text
 * @returns {string}
 */
export function parseMode(text) {
  if (typeof text !== 'string' || text === '') return ''
  const match = MODE_PATTERN.exec(text)
  return match === null ? '' : match[1]
}

/**
 * Compute the gate stage and next-step code for a real spec.
 * @param {string} status
 * @param {{ round: number, verdict: string } | null} review
 * @param {{ round: number, verdict: string } | null} test
 * @param {string} mode
 * @returns {{ stage: string, next: string }}
 */
export function specStage(status, review, test, mode = '') {
  if (status !== 'in-progress' || (review === null && test === null)) {
    if (status === 'draft') return { stage: 'G1', next: 'write-spec' }
    if (status === 'review') return { stage: 'G1', next: 'human-g1' }
    if (status === 'approved') return { stage: 'G2', next: 'write-code' }
    if (status === 'in-progress') return { stage: 'G3', next: 'implement' }
    if (status === 'implemented') return { stage: 'G5', next: 'done' }
    if (status === 'superseded') return { stage: '—', next: 'superseded' }
    if (status === 'abandoned') return { stage: '—', next: 'abandoned' }
    return { stage: '?', next: 'unknown-status' }
  }
  if ((review !== null && review.verdict !== 'approve') || (test !== null && test.verdict === 'fail')) {
    return { stage: 'G3', next: 'fix-feedback' }
  }
  if (test !== null && test.verdict === 'env-error') {
    return { stage: 'G3', next: 'fix-environment' }
  }
  if (mode === 'solo-test' && test !== null && test.verdict === 'pass') {
    return { stage: 'G4', next: 'human-pr' }
  }
  if (review !== null && test !== null) {
    return { stage: 'G4', next: 'human-pr' }
  }
  return { stage: 'G3', next: review === null ? 'wait-reviewer' : 'wait-tester' }
}

/**
 * @param {string} rootDir
 * @param {string} relativePath
 * @param {number} limit
 * @returns {Promise<string>}
 */
async function readTextInside(rootDir, relativePath, limit) {
  const root = path.resolve(rootDir)
  const target = path.resolve(root, relativePath)
  if (!isInside(root, target)) throw new PipelineError(403, 'Path outside the project')
  const realRoot = await fs.realpath(root)
  const realTarget = await fs.realpath(target)
  if (!isInside(realRoot, realTarget)) throw new PipelineError(403, 'Path outside the project')
  const stat = await fs.stat(realTarget)
  if (!stat.isFile()) throw new PipelineError(404, 'File not found')
  const size = Math.min(stat.size, limit)
  const handle = await fs.open(realTarget, 'r')
  try {
    const buffer = Buffer.alloc(size)
    const { bytesRead } = await handle.read(buffer, 0, size, 0)
    return buffer.subarray(0, bytesRead).toString('utf8')
  } finally {
    await handle.close()
  }
}

/**
 * @param {string} rootDir
 * @param {string} relativePath
 * @returns {Promise<string | null>}
 */
async function readOptionalText(rootDir, relativePath) {
  try {
    return await readTextInside(rootDir, relativePath, MAX_TASK_META_BYTES)
  } catch (error) {
    if (error instanceof PipelineError && (error.status === 403 || error.status === 404)) return null
    return null
  }
}

/**
 * @param {string} relativePath
 * @param {string[]} roots
 * @returns {boolean}
 */
function isAllowedPreviewPath(relativePath, roots) {
  const normalizedRoots = roots.map(root => String(root).replaceAll('\\', '/').replace(/^\.\/+/, '').replace(/\/+$/g, ''))
  if (relativePath === 'tasks' || relativePath.startsWith('tasks/')) return true
  return normalizedRoots.some(root => root !== '' && relativePath.startsWith(`${root}/`))
}

/**
 * @param {string} rootDir
 * @param {string[]} roots
 * @param {string} relativePath
 * @returns {Promise<{ path: string, content: string, truncated: boolean }>}
 */
export async function readPipelineFile(rootDir, roots, relativePath) {
  if (typeof rootDir !== 'string' || rootDir.trim() === '') {
    throw new PipelineError(400, 'workspace directory is required')
  }
  if (typeof relativePath !== 'string' || relativePath.trim() === '') {
    throw new PipelineError(400, 'path is required')
  }
  if (relativePath.includes('\0')) throw new PipelineError(400, 'path must not contain NUL')
  const raw = relativePath.replaceAll('\\', '/')
  if (raw.startsWith('/') || raw.endsWith('/')) throw new PipelineError(400, 'path must name a file')
  const normalized = path.posix.normalize(raw)
  if (normalized === '.' || normalized === '..' || normalized.startsWith('../') || normalized.includes('/../')) {
    throw new PipelineError(403, 'Path outside the project')
  }
  if (!isAllowedPreviewPath(normalized, Array.isArray(roots) ? roots : [])) {
    throw new PipelineError(403, 'Preview is allowed only inside spec roots and tasks/')
  }
  if (normalized.split('/').includes('runs')) {
    throw new PipelineError(403, 'Run logs are not available in the pipeline preview')
  }
  const root = path.resolve(rootDir)
  const target = path.resolve(root, normalized)
  if (!isInside(root, target)) throw new PipelineError(403, 'Path outside the project')
  let realRoot
  let realTarget
  try {
    realRoot = await fs.realpath(root)
    realTarget = await fs.realpath(target)
  } catch (error) {
    if (error && error.code === 'ENOENT') throw new PipelineError(404, 'File not found')
    throw new PipelineError(403, 'File is not accessible')
  }
  if (!isInside(realRoot, realTarget)) throw new PipelineError(403, 'Path outside the project')
  let stat
  try {
    stat = await fs.stat(realTarget)
  } catch (error) {
    if (error && error.code === 'ENOENT') throw new PipelineError(404, 'File not found')
    throw new PipelineError(403, 'File is not accessible')
  }
  if (!stat.isFile()) throw new PipelineError(404, 'File not found')
  const size = Math.min(stat.size, MAX_PREVIEW_BYTES)
  const handle = await fs.open(realTarget, 'r')
  let buffer
  try {
    buffer = Buffer.alloc(size)
    const { bytesRead } = await handle.read(buffer, 0, size, 0)
    buffer = buffer.subarray(0, bytesRead)
  } finally {
    await handle.close()
  }
  if (buffer.includes(0)) throw new PipelineError(415, 'Binary files cannot be previewed')
  return {
    path: normalized,
    content: buffer.toString('utf8'),
    truncated: stat.size > MAX_PREVIEW_BYTES,
  }
}

/**
 * @param {string} rootDir
 * @param {string[]} roots
 * @returns {Promise<{ tasks: any[], errors: string[] }>}
 */
export async function discoverPipeline(rootDir, roots) {
  if (typeof rootDir !== 'string' || rootDir.trim() === '') throw new Error('workspace directory is required')
  const root = path.resolve(rootDir)
  const scan = await scanSpecs(root, Array.isArray(roots) ? roots : [])
  const errors = [...scan.errors]
  const specs = scan.specs.filter(spec => {
    const base = path.posix.basename(spec.path)
    if (spec.kind === 'spec' && base === 'spec.md') {
      return /^\d{4}-/.test(path.posix.basename(path.posix.dirname(spec.path)))
    }
    if (spec.kind === 'file') return /^\d{4}-[^/]+\.md$/.test(base)
    return false
  })
  const specTickets = new Set()
  const ticketCounts = new Map()
  for (const spec of specs) {
    if (spec.ticket && TICKET_PATTERN.test(spec.ticket)) {
      specTickets.add(spec.ticket)
      ticketCounts.set(spec.ticket, (ticketCounts.get(spec.ticket) ?? 0) + 1)
    }
  }
  const tasksDir = path.join(root, 'tasks')
  let taskEntries = []
  try {
    taskEntries = await fs.readdir(tasksDir, { withFileTypes: true })
  } catch (error) {
    if (error && error.code !== 'ENOENT') errors.push(`Cannot read tasks/: ${error.message ?? String(error)}`)
  }
  const otherTickets = new Set()
  for (const entry of taskEntries) {
    const match = /^([A-Z]+-\d+)/.exec(entry.name)
    if (match && !specTickets.has(match[1])) otherTickets.add(match[1])
  }

  async function fileExistsInside(relative) {
    try {
      const target = path.resolve(root, relative)
      if (!isInside(root, target)) return false
      const realRoot = await fs.realpath(root)
      const realTarget = await fs.realpath(target)
      if (!isInside(realRoot, realTarget)) return false
      const stat = await fs.stat(realTarget)
      return stat.isFile()
    } catch {
      return false
    }
  }

  /** @type {Map<string, { mode: string, review: any, test: any, hasTeamResearch: boolean }>} */
  const metaCache = new Map()
  async function metaFor(ticket) {
    if (!ticket) return { mode: '', review: null, test: null, hasTeamResearch: false }
    if (metaCache.has(ticket)) return metaCache.get(ticket)
    const teamDir = `tasks/${ticket}-team`
    const [input, reviewText, testText, hasTeamResearch] = await Promise.all([
      readOptionalText(root, `${teamDir}/input.md`),
      readOptionalText(root, `${teamDir}/review.md`),
      readOptionalText(root, `${teamDir}/test-report.md`),
      fileExistsInside(`${teamDir}/research.md`),
    ])
    const meta = {
      mode: parseMode(input ?? ''),
      review: parseVerdict(reviewText ?? ''),
      test: parseVerdict(testText ?? ''),
      hasTeamResearch,
    }
    metaCache.set(ticket, meta)
    return meta
  }

  async function taskFilesFor(entry, ticket) {
    const files = []
    if (entry.isFile()) return [`tasks/${entry.name}`]
    if (!entry.isDirectory()) return files
    const relative = `tasks/${entry.name}`
    let children = []
    try {
      children = await fs.readdir(path.join(tasksDir, entry.name), { withFileTypes: true })
    } catch {
      return [`${relative}/`]
    }
    const markdown = children.filter(child => child.isFile() && child.name.toLowerCase().endsWith('.md'))
      .sort((a, b) => a.name.localeCompare(b.name))
    if (markdown.length === 0) return [`${relative}/`]
    for (const child of markdown) files.push(`${relative}/${child.name}`)
    return files
  }

  async function filesFor(ticket, specPath) {
    const files = []
    if (specPath) {
      files.push(specPath)
      if (path.posix.basename(specPath) === 'spec.md') {
        const dir = path.posix.dirname(specPath)
        for (const name of ['plan.md', 'tasks.md', 'research.md']) {
          const relative = `${dir}/${name}`
          if (await fileExistsInside(relative)) files.push(relative)
        }
      }
    }
    if (ticket) {
      for (const entry of taskEntries) {
        if (!entry.name.startsWith(`${ticket}-`)) continue
        const taskFiles = await taskFilesFor(entry, ticket)
        for (const file of taskFiles) if (!files.includes(file)) files.push(file)
      }
    }
    return files
  }

  const rows = []
  for (const spec of specs) {
    const base = path.posix.basename(spec.path)
    const specId = base === 'spec.md'
      ? path.posix.basename(path.posix.dirname(spec.path))
      : base.slice(0, -3)
    const ticket = spec.ticket && TICKET_PATTERN.test(spec.ticket) ? spec.ticket : ''
    const meta = await metaFor(ticket)
    const files = await filesFor(ticket, spec.path)
    const hasSpecResearch = path.posix.basename(spec.path) === 'spec.md'
      && files.includes(`${path.posix.dirname(spec.path)}/research.md`)
    const row = {
      key: specId || ticket,
      ticket,
      spec: specId,
      title: spec.title ?? specId,
      path: spec.path,
      status: spec.status ?? '?',
      category: spec.category ?? '?',
      risk: spec.risk ?? '',
      mode: meta.mode,
      hasResearch: meta.hasTeamResearch || hasSpecResearch,
      tasks: spec.tasks,
      review: meta.review,
      test: meta.test,
    }
    const stageInfo = specStage(row.status, row.review, row.test, row.mode)
    row.stage = stageInfo.stage
    row.next = stageInfo.next
    const warnings = []
    if (row.stage === 'G4') {
      if (row.tasks && row.tasks.done < row.tasks.total) {
        warnings.push({ code: 'unfinished-tasks', count: row.tasks.total - row.tasks.done })
      }
      if (row.review && row.test && row.review.round !== row.test.round) {
        warnings.push({ code: 'round-mismatch', reviewRound: row.review.round, testRound: row.test.round })
      }
    }
    if (ticket && (ticketCounts.get(ticket) ?? 0) > 1) {
      warnings.push({ code: 'multiple-specs', count: ticketCounts.get(ticket) })
    }
    row.warnings = warnings
    row.files = files
    rows.push(row)
  }

  for (const ticket of [...otherTickets].sort()) {
    const meta = await metaFor(ticket)
    const stageInfo = meta.mode && MODE_CATEGORY[meta.mode] !== undefined
      ? { stage: 'G0', next: meta.hasTeamResearch ? 'research-ready' : 'ticket-created' }
      : { stage: '—', next: 'no-spec' }
    rows.push({
      key: ticket,
      ticket,
      spec: '',
      title: '',
      path: '',
      status: '',
      category: meta.mode && MODE_CATEGORY[meta.mode] !== undefined ? MODE_CATEGORY[meta.mode] : '',
      risk: '',
      mode: meta.mode,
      hasResearch: meta.hasTeamResearch,
      stage: stageInfo.stage,
      next: stageInfo.next,
      tasks: null,
      review: meta.review,
      test: meta.test,
      warnings: [],
      files: await filesFor(ticket, ''),
    })
  }

  return { tasks: rows, errors }
}
