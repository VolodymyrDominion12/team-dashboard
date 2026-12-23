import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createTaskInput } from '../lib/intake.js'
import { createPipelineRunner } from '../lib/pipeline-runner.js'
import { discoverPipeline } from '../lib/pipeline.js'

async function tempRoot(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-runner-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  return root
}

async function waitForIdle(runner, root) {
  for (let i = 0; i < 100; i += 1) {
    const state = await runner.list(root)
    if (state.active.length === 0) return state
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  throw new Error('Runner did not become idle in time')
}

test('research run writes research.md and bounded log and flips G0 to research-ready', async (t) => {
  const root = await tempRoot(t)
  await createTaskInput(root, { ticket: 'FS-4001', title: 'Research task', mode: 'full', research: true })

  const runner = createPipelineRunner({
    resolveRole: async (_dir, action) => ({ roleName: action === 'research' ? 'researcher' : 'author' }),
    executeRole: async params => {
      assert.match(params.prompt, /# Дослідження: FS-4001/)
      return {
        ok: true,
        output: '# Дослідження: FS-4001\n\nЗнайдено модуль auth.js.',
        model: 'deepseek-official/deepseek-flash',
        attempts: [{ model: 'deepseek-official/deepseek-flash', status: 'completed' }],
      }
    },
  })

  const started = await runner.start({ directory: root, ticket: 'FS-4001', action: 'research' })
  assert.equal(started.ok, true)
  assert.equal(started.run.status, 'running')

  const state = await waitForIdle(runner, root)
  assert.equal(state.recent.length, 1)
  assert.equal(state.recent[0].status, 'completed')
  assert.equal(state.recent[0].researchPath, 'tasks/FS-4001-team/research.md')
  assert.match(state.recent[0].logPath, /^tasks\/FS-4001-team\/runs\//)

  const research = await fs.readFile(path.join(root, 'tasks/FS-4001-team/research.md'), 'utf8')
  assert.match(research, /auth\.js/)

  const pipeline = await discoverPipeline(root, ['specs'])
  const row = pipeline.tasks.find(item => item.ticket === 'FS-4001')
  assert.equal(row.stage, 'G0')
  assert.equal(row.next, 'research-ready')
  assert.equal(row.hasResearch, true)
})

test('enforces max 1 author and max 3 concurrent runs and supports stop', async (t) => {
  const root = await tempRoot(t)
  for (const ticket of ['FS-4010', 'FS-4011', 'FS-4012', 'FS-4013']) {
    await createTaskInput(root, { ticket, title: `Task ${ticket}`, mode: 'full' })
  }
  const resolvers = new Map()
  const runner = createPipelineRunner({
    resolveRole: async (_dir, action) => ({ roleName: action === 'research' ? 'researcher' : 'author' }),
    executeRole: async params => new Promise(resolve => {
      const done = () => resolve({ ok: false, output: '', error: 'aborted' })
      if (params.signal.aborted) {
        done()
        return
      }
      params.signal.addEventListener('abort', done, { once: true })
      resolvers.set(params.label, resolve)
    }),
  })

  const r1 = await runner.start({ directory: root, ticket: 'FS-4010', action: 'author' })
  await assert.rejects(
    () => runner.start({ directory: root, ticket: 'FS-4011', action: 'author' }),
    error => error.status === 409,
  )
  const r2 = await runner.start({ directory: root, ticket: 'FS-4011', action: 'research' })
  await assert.rejects(
    () => runner.start({ directory: root, ticket: 'FS-4011', action: 'research' }),
    error => error.status === 409,
  )
  await runner.start({ directory: root, ticket: 'FS-4012', action: 'research' })
  await assert.rejects(
    () => runner.start({ directory: root, ticket: 'FS-4013', action: 'research' }),
    error => error.status === 409,
  )

  const stopped = await runner.stop(root, r1.run.id)
  assert.equal(stopped.stopped, true)
  const notFound = await runner.stop(root, 'missing-id')
  assert.equal(notFound.stopped, false)
  assert.ok(r2.run.id)

  runner.dispose()
  const state = await waitForIdle(runner, root)
  assert.equal(state.active.length, 0)
  assert.ok(state.recent.every(item => item.status === 'stopped'))
})
