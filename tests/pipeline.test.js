import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  MAX_PREVIEW_BYTES,
  discoverPipeline,
  parseMode,
  parseVerdict,
  readPipelineFile,
  specStage,
} from '../lib/pipeline.js'

async function tempRoot(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-pipeline-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  return root
}

async function write(root, relative, content) {
  const target = path.join(root, relative)
  await fs.mkdir(path.dirname(target), { recursive: true })
  await fs.writeFile(target, content, 'utf8')
}

function specFile({ id, title, status, category = 'A', ticket = '', risk = 'medium' }) {
  return `---
id: ${id}
title: "${title}"
status: ${status}
category: ${category}
${ticket ? `ticket: "${ticket}"\n` : ''}risk: ${risk}
---
# ${title}
`
}

test('parseVerdict picks the latest round and last entry of that round', () => {
  const text = `## Раунд 1 — 2026-12-21 — Вердикт: changes-requested
## Раунд 2 — 2026-12-22 — Вердикт: \`changes-requested\`
## Раунд 2 — 2026-12-22 — Вердикт: approve
`
  assert.deepEqual(parseVerdict(text), { round: 2, verdict: 'approve' })
  assert.deepEqual(parseVerdict('## Раунд 1 — Вердикт: pass'), { round: 1, verdict: 'pass' })
  assert.equal(parseVerdict('no verdict here'), null)
})

test('parseMode reads the dashboard task mode', () => {
  assert.equal(parseMode('- **Режим:** `review` (категорія B)'), 'review')
  assert.equal(parseMode('- **Режим:** `solo-test`'), 'solo-test')
  assert.equal(parseMode('no mode'), '')
})

test('specStage maps status and verdict combinations without treating other statuses as verdict-driven', () => {
  const verdicts = {
    approve: { round: 1, verdict: 'approve' },
    changes: { round: 1, verdict: 'changes-requested' },
    pass: { round: 1, verdict: 'pass' },
    fail: { round: 1, verdict: 'fail' },
    env: { round: 1, verdict: 'env-error' },
  }
  assert.deepEqual(specStage('draft', null, null), { stage: 'G1', next: 'write-spec' })
  assert.deepEqual(specStage('review', verdicts.changes, verdicts.fail), { stage: 'G1', next: 'human-g1' })
  assert.deepEqual(specStage('approved', null, null), { stage: 'G2', next: 'write-code' })
  assert.deepEqual(specStage('implemented', null, null), { stage: 'G5', next: 'done' })
  assert.deepEqual(specStage('superseded', null, null), { stage: '—', next: 'superseded' })
  assert.deepEqual(specStage('abandoned', null, null), { stage: '—', next: 'abandoned' })
  assert.deepEqual(specStage('strange', null, null), { stage: '?', next: 'unknown-status' })
  assert.deepEqual(specStage('in-progress', null, null), { stage: 'G3', next: 'implement' })
  assert.deepEqual(specStage('in-progress', verdicts.changes, null), { stage: 'G3', next: 'fix-feedback' })
  assert.deepEqual(specStage('in-progress', null, verdicts.fail), { stage: 'G3', next: 'fix-feedback' })
  assert.deepEqual(specStage('in-progress', verdicts.approve, verdicts.env), { stage: 'G3', next: 'fix-environment' })
  assert.deepEqual(specStage('in-progress', verdicts.approve, null), { stage: 'G3', next: 'wait-tester' })
  assert.deepEqual(specStage('in-progress', null, verdicts.pass), { stage: 'G3', next: 'wait-reviewer' })
  assert.deepEqual(specStage('in-progress', verdicts.approve, verdicts.pass), { stage: 'G4', next: 'human-pr' })
  assert.deepEqual(specStage('in-progress', null, verdicts.pass, 'solo-test'), { stage: 'G4', next: 'human-pr' })
})

test('discovers specs, ticket-only tasks, quick specs, verdicts, modes and warnings', async (t) => {
  const root = await tempRoot(t)
  await write(root, 'specs/0001-draft/spec.md', specFile({ id: '0001', title: 'Draft task', status: 'draft', ticket: 'FS-1001' }))
  await write(root, 'specs/0002-approved/spec.md', specFile({ id: '0002', title: 'Approved task', status: 'approved' }))
  await write(root, 'specs/0003-working/spec.md', specFile({ id: '0003', title: 'Working task', status: 'in-progress', ticket: 'FS-1003' }))
  await write(root, 'specs/0004-green/spec.md', specFile({ id: '0004', title: 'Green task', status: 'in-progress', ticket: 'FS-1004' }))
  await write(root, 'specs/0004-green/tasks.md', '- [x] done\n- [ ] todo\n')
  await write(root, 'specs/0004-green/plan.md', '# Plan\n')
  await write(root, 'specs/0004-green/research.md', '# Research\n')
  await write(root, 'specs/0005-solo/spec.md', specFile({ id: '0005', title: 'Solo task', status: 'in-progress', ticket: 'FS-1005' }))
  await write(root, 'specs/0006-fix/spec.md', specFile({ id: '0006', title: 'Fix task', status: 'in-progress', ticket: 'FS-1006' }))
  await write(root, 'specs/0007-env/spec.md', specFile({ id: '0007', title: 'Env task', status: 'in-progress', ticket: 'FS-1007' }))
  await write(root, 'specs/0008-done/spec.md', specFile({ id: '0008', title: 'Done task', status: 'implemented' }))
  await write(root, 'specs/0009-review/spec.md', specFile({ id: '0009', title: 'Review task', status: 'review' }))
  await write(root, 'specs/0010-superseded/spec.md', specFile({ id: '0010', title: 'Old task', status: 'superseded' }))
  await write(root, 'specs/0011-quick.md', specFile({ id: '0011', title: 'Quick task', status: 'approved', category: 'B', ticket: 'FS-1011' }))
  await write(root, 'specs/0012-extra/spec.md', specFile({ id: '0012', title: 'Extra task', status: 'draft', ticket: 'FS-1001' }))

  await write(root, 'tasks/FS-1004-team/input.md', '- **Режим:** `review`\n')
  await write(root, 'tasks/FS-1004-team/review.md', '## Раунд 2 — 2026-12-22 — Вердикт: approve\n')
  await write(root, 'tasks/FS-1004-team/test-report.md', '## Раунд 1 — 2026-12-22 — Вердикт: pass\n')
  await write(root, 'tasks/FS-1005-team/input.md', '- **Режим:** `solo-test`\n')
  await write(root, 'tasks/FS-1005-team/test-report.md', '## Раунд 1 — 2026-12-22 — Вердикт: pass\n')
  await write(root, 'tasks/FS-1006-team/review.md', '## Раунд 1 — 2026-12-22 — Вердикт: changes-requested\n')
  await write(root, 'tasks/FS-1007-team/review.md', '## Раунд 1 — 2026-12-22 — Вердикт: approve\n')
  await write(root, 'tasks/FS-1007-team/test-report.md', '## Раунд 1 — 2026-12-22 — Вердикт: env-error\n')
  await write(root, 'tasks/FS-2001-team/input.md', '- **Режим:** `solo` (категорія C)\n')
  await write(root, 'tasks/FS-2002-team/input.md', 'Task without a mode\n')
  await write(root, 'tasks/FS-2003-team/input.md', '- **Режим:** `full` (категорія A)\n')
  await write(root, 'tasks/FS-2003-team/research.md', '# Deep research\n')

  const result = await discoverPipeline(root, ['specs'])
  assert.deepEqual(result.errors, [])
  const bySpec = Object.fromEntries(result.tasks.filter(row => row.spec).map(row => [row.spec, row]))
  const byTicket = Object.fromEntries(result.tasks.filter(row => !row.spec).map(row => [row.ticket, row]))

  assert.equal(bySpec['0001-draft'].stage, 'G1')
  assert.equal(bySpec['0001-draft'].next, 'write-spec')
  assert.equal(bySpec['0001-draft'].ticket, 'FS-1001')
  assert.equal(bySpec['0001-draft'].title, 'Draft task')
  assert.ok(bySpec['0001-draft'].warnings.some(warning => warning.code === 'multiple-specs' && warning.count === 2))
  assert.equal(bySpec['0002-approved'].stage, 'G2')
  assert.equal(bySpec['0003-working'].stage, 'G3')
  assert.equal(bySpec['0003-working'].next, 'implement')
  assert.equal(bySpec['0004-green'].stage, 'G4')
  assert.equal(bySpec['0004-green'].next, 'human-pr')
  assert.deepEqual(bySpec['0004-green'].review, { round: 2, verdict: 'approve' })
  assert.deepEqual(bySpec['0004-green'].test, { round: 1, verdict: 'pass' })
  assert.equal(bySpec['0004-green'].mode, 'review')
  assert.deepEqual(bySpec['0004-green'].tasks, { done: 1, total: 2 })
  assert.deepEqual(bySpec['0004-green'].warnings, [
    { code: 'unfinished-tasks', count: 1 },
    { code: 'round-mismatch', reviewRound: 2, testRound: 1 },
  ])
  assert.ok(bySpec['0004-green'].files.includes('specs/0004-green/spec.md'))
  assert.ok(bySpec['0004-green'].files.includes('specs/0004-green/plan.md'))
  assert.ok(bySpec['0004-green'].files.includes('specs/0004-green/tasks.md'))
  assert.ok(bySpec['0004-green'].files.includes('specs/0004-green/research.md'))
  assert.equal(bySpec['0004-green'].hasResearch, true)
  assert.equal(bySpec['0002-approved'].hasResearch, false)
  assert.ok(bySpec['0004-green'].files.includes('tasks/FS-1004-team/review.md'))
  assert.equal(bySpec['0005-solo'].stage, 'G4')
  assert.equal(bySpec['0005-solo'].next, 'human-pr')
  assert.equal(bySpec['0006-fix'].next, 'fix-feedback')
  assert.equal(bySpec['0007-env'].next, 'fix-environment')
  assert.equal(bySpec['0008-done'].stage, 'G5')
  assert.equal(bySpec['0009-review'].next, 'human-g1')
  assert.equal(bySpec['0010-superseded'].stage, '—')
  assert.equal(bySpec['0011-quick'].stage, 'G2')
  assert.equal(bySpec['0011-quick'].ticket, 'FS-1011')
  assert.equal(bySpec['0012-extra'].warnings[0].code, 'multiple-specs')

  assert.equal(byTicket['FS-2001'].stage, 'G0')
  assert.equal(byTicket['FS-2001'].next, 'ticket-created')
  assert.equal(byTicket['FS-2001'].hasResearch, false)
  assert.equal(byTicket['FS-2001'].category, 'C')
  assert.equal(byTicket['FS-2002'].stage, '—')
  assert.equal(byTicket['FS-2002'].next, 'no-spec')
  assert.equal(byTicket['FS-2003'].stage, 'G0')
  assert.equal(byTicket['FS-2003'].next, 'research-ready')
  assert.equal(byTicket['FS-2003'].hasResearch, true)
  assert.equal(byTicket['FS-2003'].category, 'A')
  assert.ok(byTicket['FS-2003'].files.includes('tasks/FS-2003-team/research.md'))
  assert.ok(byTicket['FS-2001'].files.includes('tasks/FS-2001-team/input.md'))
})

test('rejects invalid ticket placeholders in spec frontmatter', async (t) => {
  const root = await tempRoot(t)
  await write(root, 'specs/0001-placeholder/spec.md', specFile({
    id: '0001', title: 'Placeholder', status: 'draft', ticket: 'FS-XXXX',
  }))
  const result = await discoverPipeline(root, ['specs'])
  const row = result.tasks.find(item => item.spec === '0001-placeholder')
  assert.equal(row.ticket, '')
  assert.equal(row.stage, 'G1')
})

test('readPipelineFile allows safe task/spec text and blocks escapes, runs and binaries', async (t) => {
  const root = await tempRoot(t)
  await write(root, 'specs/0001/spec.md', '# spec\n')
  await write(root, 'tasks/FS-1-team/review.md', '## Раунд 1 — Вердикт: approve\n')
  await write(root, 'tasks/FS-1-team/runs/run.md', 'secret run log\n')
  await write(root, 'specs/0001/binary.txt', 'before\u0000after')
  await write(root, '.dsh/team.yml', 'version: 2\n')
  const large = 'x'.repeat(MAX_PREVIEW_BYTES + 10)
  await write(root, 'specs/0001/large.txt', large)

  const spec = await readPipelineFile(root, ['specs'], 'specs/0001/spec.md')
  assert.equal(spec.path, 'specs/0001/spec.md')
  assert.equal(spec.content, '# spec\n')
  assert.equal(spec.truncated, false)

  const review = await readPipelineFile(root, ['specs'], 'tasks/FS-1-team/review.md')
  assert.match(review.content, /approve/)

  const clipped = await readPipelineFile(root, ['specs'], 'specs/0001/large.txt')
  assert.equal(clipped.truncated, true)
  assert.equal(clipped.content.length, MAX_PREVIEW_BYTES)

  await assert.rejects(() => readPipelineFile(root, ['specs'], 'specs/0002/spec.md'), error => error.status === 404)
  await assert.rejects(() => readPipelineFile(root, ['specs'], '../outside.md'), error => error.status === 403)
  await assert.rejects(() => readPipelineFile(root, ['specs'], '.dsh/team.yml'), error => error.status === 403)
  await assert.rejects(() => readPipelineFile(root, ['specs'], 'tasks/FS-1-team/runs/run.md'), error => error.status === 403)
  await assert.rejects(() => readPipelineFile(root, ['specs'], 'specs/0001/binary.txt'), error => error.status === 415)
  await assert.rejects(() => readPipelineFile(root, ['specs'], 'specs/0001/'), error => error.status === 400)
})

test('readPipelineFile rejects symlinks leaving the workspace', async (t) => {
  const root = await tempRoot(t)
  const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-pipeline-outside-'))
  t.after(() => fs.rm(outside, { recursive: true, force: true }))
  await write(outside, 'secret.md', 'secret\n')
  await fs.mkdir(path.join(root, 'specs'), { recursive: true })
  await fs.symlink(path.join(outside, 'secret.md'), path.join(root, 'specs', 'linked.md'))
  await assert.rejects(
    () => readPipelineFile(root, ['specs'], 'specs/linked.md'),
    error => error.status === 403,
  )
})
