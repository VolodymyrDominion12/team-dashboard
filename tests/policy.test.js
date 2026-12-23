import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  MAX_PROMPT_BYTES,
  buildRolePrompt,
  describeProjectRoles,
  describeRoleModels,
  formatModelRoute,
  formatRoleList,
  planRoleRoutes,
  readRolePrompt,
} from '../lib/team-config.js'

const ROLE = {
  name: 'reviewer',
  prompt: 'agents/roles/reviewer.md',
  models: [
    { provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'high' },
    { provider: 'other', model: 'backup' },
  ],
}
const ROUTE = { provider: 'deepseek-official', model: 'deepseek-flash' }
const BACKUP = { provider: 'other', model: 'backup' }

test('planRoleRoutes keeps the configured order and applies the allowed routes', () => {
  const plan = planRoleRoutes(ROLE, {
    allowedRoutes: [ROUTE, BACKUP],
    defaultRoute: undefined,
    parentSelection: undefined,
  })
  assert.deepEqual(plan.skipped, [])
  assert.deepEqual(plan.candidates, [
    { source: 'role', agentOptions: { provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'high' } },
    { source: 'role', agentOptions: { provider: 'other', model: 'backup' } },
  ])
})

test('planRoleRoutes skips disallowed routes with a reason', () => {
  const plan = planRoleRoutes(ROLE, {
    allowedRoutes: [BACKUP],
    defaultRoute: undefined,
    parentSelection: ROUTE,
  })
  assert.deepEqual(plan.candidates, [
    { source: 'role', agentOptions: { provider: 'other', model: 'backup' } },
  ])
  assert.deepEqual(plan.skipped, [
    { model: ROLE.models[0], reason: 'not-allowed' },
  ])
})

test('disabled model selection allows only the parent route', () => {
  const matching = planRoleRoutes(ROLE, {
    allowedRoutes: undefined,
    defaultRoute: undefined,
    parentSelection: ROUTE,
  })
  assert.deepEqual(matching.candidates, [
    { source: 'role', agentOptions: { provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'high' } },
  ])
  assert.deepEqual(matching.skipped, [
    { model: ROLE.models[1], reason: 'model-selection-disabled' },
  ])

  const none = planRoleRoutes(ROLE, {
    allowedRoutes: undefined,
    defaultRoute: undefined,
    parentSelection: undefined,
  })
  assert.deepEqual(none.candidates, [])
  assert.equal(none.skipped.length, 2)
})

test('roles without models use the default route or inherit the parent', () => {
  const plain = { name: 'tester', prompt: 'agents/roles/tester.md', models: [] }
  assert.deepEqual(planRoleRoutes(plain, {
    allowedRoutes: undefined,
    defaultRoute: ROUTE,
    parentSelection: undefined,
  }), {
    candidates: [{ source: 'default', agentOptions: { provider: 'deepseek-official', model: 'deepseek-flash' } }],
    skipped: [],
  })
  assert.deepEqual(planRoleRoutes(plain, {
    allowedRoutes: undefined,
    defaultRoute: undefined,
    parentSelection: ROUTE,
  }), { candidates: [{ source: 'parent' }], skipped: [] })
})

test('project-page model description lists the chain and allow state', () => {
  const plain = { name: 'tester', prompt: 'agents/roles/tester.md', models: [] }
  assert.deepEqual(describeRoleModels(ROLE, { allowedRoutes: [ROUTE], defaultRoute: undefined }), [
    {
      kind: 'role',
      provider: 'deepseek-official',
      model: 'deepseek-flash',
      reasoningEffort: 'high',
      allowed: true,
    },
    {
      kind: 'role',
      provider: 'other',
      model: 'backup',
      allowed: false,
    },
  ])
  assert.deepEqual(describeRoleModels(ROLE, { allowedRoutes: undefined, defaultRoute: undefined }), [
    {
      kind: 'role',
      provider: 'deepseek-official',
      model: 'deepseek-flash',
      reasoningEffort: 'high',
      allowed: null,
    },
    {
      kind: 'role',
      provider: 'other',
      model: 'backup',
      allowed: null,
    },
  ])
  assert.deepEqual(describeRoleModels(plain, { allowedRoutes: [ROUTE], defaultRoute: ROUTE }), [
    { kind: 'default', provider: 'deepseek-official', model: 'deepseek-flash' },
  ])
  assert.deepEqual(describeRoleModels(plain, { allowedRoutes: [ROUTE], defaultRoute: undefined }), [
    { kind: 'parent' },
  ])
})

test('project-page role details mark prompt availability and model chains', async (t) => {
  const root = await tempProject(t)
  await fs.mkdir(path.join(root, 'agents', 'roles'), { recursive: true })
  await fs.writeFile(path.join(root, 'agents', 'roles', 'reviewer.md'), 'Review.', 'utf8')
  const config = {
    version: 2,
    defaultRole: 'reviewer',
    specs: { roots: ['specs'] },
    roles: {
      reviewer: ROLE,
      missing: { name: 'missing', prompt: 'agents/roles/missing.md', models: [] },
    },
  }
  const details = await describeProjectRoles(root, config, { allowedRoutes: [ROUTE], defaultRoute: ROUTE })
  assert.equal(details.reviewer.promptOk, true)
  assert.equal(details.reviewer.models[0].kind, 'role')
  assert.equal(details.reviewer.models[0].allowed, true)
  assert.equal(details.reviewer.models[1].allowed, false)
  assert.equal(details.missing.promptOk, false)
  assert.match(details.missing.promptError, /not found/)
  assert.equal(details.missing.models[0].kind, 'default')
})

test('role prompt is prepended to the task', () => {
  const prompt = buildRolePrompt('reviewer', '  Review the diff.  ', 'Check the auth change.')
  assert.match(prompt, /^# Role: reviewer\n\nReview the diff\./)
  assert.match(prompt, /# Task\n\nCheck the auth change\.$/)
})

test('team_roles output names roles, the model chain and defaultRole', () => {
  const config = {
    version: 2,
    defaultRole: 'reviewer',
    specs: { roots: [] },
    roles: {
      author: { name: 'author', description: 'Writes code', prompt: 'a.md', models: [] },
      reviewer: ROLE,
    },
  }
  const text = formatRoleList(config, ROUTE, '/project/.dsh/team.yml')
  assert.match(text, /default: reviewer/)
  assert.match(text, /author — Writes code: models deepseek-official\/deepseek-flash \(default subagent route\)/)
  assert.match(text, /reviewer: models deepseek-official\/deepseek-flash, effort high -> other\/backup/)
  assert.equal(formatModelRoute(ROLE.models[0]), 'deepseek-official/deepseek-flash, effort high')
})

async function tempProject(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-prompt-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  return root
}

test('readRolePrompt reads a file inside the project', async (t) => {
  const root = await tempProject(t)
  await fs.mkdir(path.join(root, 'agents', 'roles'), { recursive: true })
  await fs.writeFile(path.join(root, 'agents', 'roles', 'reviewer.md'), 'Be a reviewer.', 'utf8')
  assert.equal(await readRolePrompt(root, 'agents/roles/reviewer.md'), 'Be a reviewer.')
})

test('readRolePrompt rejects missing, escaping, symlinked, oversized and non-file prompts', async (t) => {
  const root = await tempProject(t)
  await assert.rejects(() => readRolePrompt(root, 'missing.md'), /not found/)
  await assert.rejects(() => readRolePrompt(root, '../outside.md'), /must stay inside/)

  const outsideDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-outside-'))
  t.after(() => fs.rm(outsideDir, { recursive: true, force: true }))
  const outside = path.join(outsideDir, 'prompt.md')
  await fs.writeFile(outside, 'secret', 'utf8')
  await fs.symlink(outside, path.join(root, 'link.md'))
  await assert.rejects(() => readRolePrompt(root, 'link.md'), /resolves outside/)

  await fs.writeFile(path.join(root, 'big.md'), 'x'.repeat(MAX_PROMPT_BYTES + 1), 'utf8')
  await assert.rejects(() => readRolePrompt(root, 'big.md'), /larger than/)

  await fs.mkdir(path.join(root, 'dir.md'))
  await assert.rejects(() => readRolePrompt(root, 'dir.md'), /not a regular file/)
})
