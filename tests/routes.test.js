import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { apply } from '../index.js'
import { loadTeamConfig } from '../lib/team-config.js'

const CONFIG = `# keep me? the editor does not
version: 2
defaultRole: author
specs:
  roots: [specs]
roles:
  author:
    prompt: prompts/author.md
    models: [{ provider: deepseek-official, model: deepseek-flash }]
  reviewer:
    description: "Reviews"
    prompt: prompts/reviewer.md
    models: [{ provider: deepseek-official, model: deepseek-flash }]
`

async function tempProject(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-routes-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  await writeFile(path.join(root, '.dsh', 'team.yml'), CONFIG)
  await writeFile(path.join(root, 'prompts', 'author.md'), 'Author role.')
  await writeFile(path.join(root, 'prompts', 'reviewer.md'), 'Review role.')
  await writeFile(path.join(root, 'specs', '0001-demo', 'spec.md'), `---
id: "0001"
title: "Demo"
status: approved
---
# Demo
`)
  await writeFile(path.join(root, 'specs', '0001-demo', 'tasks.md'), '- [x] one\n- [ ] two\n')
  return root
}

async function writeFile(target, content) {
  await fs.mkdir(path.dirname(target), { recursive: true })
  await fs.writeFile(target, content, 'utf8')
}

function makeFakeShell(resultFactory) {
  const resolves = []
  const executes = []
  return {
    resolves,
    executes,
    resolve(request) {
      resolves.push(request)
      return {
        ...request,
        timeoutMs: Math.min(request.timeoutMs ?? 120000, 600000),
        stdoutMaxBytes: request.stdoutMaxBytes,
        onExpiry: request.onExpiry ?? 'kill',
      }
    },
    async execute(spec) {
      executes.push(spec)
      return {
        async result() {
          return await resultFactory(spec)
        },
        kill() {
          return true
        },
      }
    },
  }
}

function shellResult(overrides = {}) {
  return {
    exitCode: 0,
    signal: null,
    timedOut: false,
    aborted: false,
    timeoutMs: 120000,
    stdout: { text: 'ok', truncated: false },
    stderr: { text: '', truncated: false },
    ...overrides,
  }
}

async function createEnvironment(root, options = {}) {
  const routes = new Map()
  const tools = new Map()
  const workspace = { id: 'ws-1', title: 'Demo', path: root }
  const selection = {
    allowedRoutes: () => [{ provider: 'deepseek-official', model: 'deepseek-flash' }],
    defaultRoute: () => undefined,
  }
  const llm = {
    listProviders: () => [
      { id: 'deepseek-official', name: 'DeepSeek' },
      { id: 'other', name: 'Other' },
    ],
    listModels: async (providerId) => providerId === 'deepseek-official'
      ? [{ provider: 'deepseek-official', id: 'deepseek-flash', name: 'DeepSeek Flash' }]
      : [{ provider: 'other', id: 'backup', name: 'Backup' }],
  }
  const shell = options.shell === undefined
    ? makeFakeShell(async () => shellResult())
    : options.shell
  const ctx = {
    effect(fn) {
      const result = fn()
      return typeof result === 'function' ? result : () => {}
    },
    on() {
      return () => {}
    },
    get(key) {
      if (key === 'llm') return llm
      if (key === 'subagentModelSelection') return selection
      if (key === 'shell') return shell
      if (key === 'agents') return options.agents
      return undefined
    },
    tools: {
      register(definition) {
        tools.set(definition.name, definition)
        return () => {}
      },
    },
    webServer: {
      register(route) {
        routes.set(route.path, route)
        return () => {}
      },
    },
    subagents: {
      getProvider: () => ({ name: 'spawn' }),
      resolveMaxDepth: () => 1,
      startActivation: async () => {
        throw new Error('not used in route tests')
      },
    },
    workspaceRegistry: {
      list: () => [workspace],
      get: id => id === workspace.id ? workspace : undefined,
    },
    workingDirectory: { get: () => root },
    llm,
  }
  apply(ctx)
  return { routes, tools, shell, ctx }
}

function makeResponse() {
  return {
    status: 0,
    headers: {},
    body: '',
    writeHead(status, headers) {
      this.status = status
      this.headers = headers
    },
    end(chunk) {
      if (chunk !== undefined) this.body += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk)
    },
  }
}

async function callRoute(routes, path, options = {}) {
  const {
    method = 'GET',
    peer = { principal: { kind: 'owner' } },
    body = undefined,
    contentType = 'application/json',
  } = options
  const route = routes.get(path.split('?', 1)[0])
  assert.ok(route, `route ${path.split('?', 1)[0]} is registered`)
  const res = makeResponse()
  let req
  if (method === 'POST') {
    req = Readable.from([Buffer.from(JSON.stringify(body ?? {}))])
    req.method = method
    req.url = path
    req.headers = { 'content-type': contentType }
  } else {
    req = { method, url: path, headers: {} }
  }
  await route.handler(req, res, peer)
  let json = null
  try {
    json = res.body === '' ? null : JSON.parse(res.body)
  } catch {
    json = null
  }
  return { status: res.status, headers: res.headers, body: res.body, json }
}

test('registers the public tools and owner-only routes', async (t) => {
  const root = await tempProject(t)
  const { routes, tools } = await createEnvironment(root)
  assert.deepEqual([...tools.keys()].sort(), [
    'team_command',
    'team_commands',
    'team_roles',
    'team_run',
    'team_spawn',
  ])
  assert.ok(routes.has('/dsh-team-dashboard/workspaces'))
  assert.ok(routes.has('/dsh-team-dashboard/team'))
  assert.ok(routes.has('/dsh-team-dashboard/models'))
  assert.ok(routes.has('/dsh-team-dashboard/specs'))
  assert.ok(routes.has('/dsh-team-dashboard/role-models'))
  assert.ok(routes.has('/dsh-team-dashboard/commands'))
  assert.ok(routes.has('/dsh-team-dashboard/commands/run'))
  assert.ok(routes.has('/dsh-team-dashboard/commands/stop'))
  assert.ok(routes.has('/dsh-team-dashboard/pipeline'))
  assert.ok(routes.has('/dsh-team-dashboard/pipeline/file'))
  const unauthorized = await callRoute(routes, '/dsh-team-dashboard/models', {
    peer: { principal: { kind: 'user' } },
  })
  assert.equal(unauthorized.status, 403)
  const unauthorizedCommands = await callRoute(routes, '/dsh-team-dashboard/commands?workspaceId=ws-1', {
    peer: { principal: { kind: 'user' } },
  })
  assert.equal(unauthorizedCommands.status, 403)
  const unauthorizedPipeline = await callRoute(routes, '/dsh-team-dashboard/pipeline?workspaceId=ws-1', {
    peer: { principal: { kind: 'user' } },
  })
  assert.equal(unauthorizedPipeline.status, 403)
  const wrongMethod = await callRoute(routes, '/dsh-team-dashboard/workspaces', { method: 'POST', body: {} })
  assert.equal(wrongMethod.status, 405)
})

test('serves workspaces, team details, specs and the model catalog to the owner', async (t) => {
  const root = await tempProject(t)
  const { routes } = await createEnvironment(root)

  const workspaces = await callRoute(routes, '/dsh-team-dashboard/workspaces')
  assert.equal(workspaces.status, 200)
  assert.deepEqual(workspaces.json.workspaces.map(item => item.id), ['ws-1'])

  const team = await callRoute(routes, '/dsh-team-dashboard/team?workspaceId=ws-1')
  assert.equal(team.status, 200)
  assert.equal(team.json.state, 'ok')
  assert.equal(team.json.config.version, 2)
  assert.deepEqual(team.json.config.specs.roots, ['specs'])
  assert.deepEqual(team.json.details.author.models, [{
    kind: 'role',
    provider: 'deepseek-official',
    model: 'deepseek-flash',
    allowed: true,
  }])

  const specs = await callRoute(routes, '/dsh-team-dashboard/specs?workspaceId=ws-1')
  assert.equal(specs.status, 200)
  assert.deepEqual(specs.json.roots, ['specs'])
  assert.equal(specs.json.specs.length, 1)
  assert.equal(specs.json.specs[0].id, '0001')
  assert.equal(specs.json.specs[0].status, 'approved')
  assert.deepEqual(specs.json.specs[0].tasks, { done: 1, total: 2 })

  const models = await callRoute(routes, '/dsh-team-dashboard/models')
  assert.equal(models.status, 200)
  assert.equal(models.json.providers.length, 2)
  const flash = models.json.providers.find(provider => provider.id === 'deepseek-official').models[0]
  const backup = models.json.providers.find(provider => provider.id === 'other').models[0]
  assert.equal(flash.allowed, true)
  assert.equal(backup.allowed, false)
  assert.deepEqual(models.json.selection.allowedRoutes, [{ provider: 'deepseek-official', model: 'deepseek-flash' }])
})

test('serves the AI Pipeline projection and safe text previews to the owner', async (t) => {
  const root = await tempProject(t)
  const { routes } = await createEnvironment(root)
  await writeFile(path.join(root, 'tasks', 'FS-2001-team', 'input.md'), '- **Режим:** `solo` (категорія C)\n')
  await writeFile(path.join(root, 'tasks', 'FS-2001-team', 'runs', 'run.md'), 'secret run log\n')

  const pipeline = await callRoute(routes, '/dsh-team-dashboard/pipeline?workspaceId=ws-1')
  assert.equal(pipeline.status, 200)
  assert.deepEqual(pipeline.json.roots, ['specs'])
  assert.equal(pipeline.json.configState, 'ok')
  assert.deepEqual(pipeline.json.configErrors, [])
  assert.deepEqual(pipeline.json.errors, [])
  const spec = pipeline.json.tasks.find(task => task.spec === '0001-demo')
  assert.equal(spec.stage, 'G2')
  assert.equal(spec.next, 'write-code')
  assert.deepEqual(spec.tasks, { done: 1, total: 2 })
  const ticketOnly = pipeline.json.tasks.find(task => task.ticket === 'FS-2001')
  assert.equal(ticketOnly.stage, 'G0')
  assert.equal(ticketOnly.next, 'ticket-created')

  const file = await callRoute(routes, '/dsh-team-dashboard/pipeline/file?workspaceId=ws-1&path=specs%2F0001-demo%2Fspec.md')
  assert.equal(file.status, 200)
  assert.equal(file.json.path, 'specs/0001-demo/spec.md')
  assert.match(file.json.content, /id: "0001"/)
  assert.equal(file.json.truncated, false)

  const taskFile = await callRoute(routes, '/dsh-team-dashboard/pipeline/file?workspaceId=ws-1&path=tasks%2FFS-2001-team%2Finput.md')
  assert.equal(taskFile.status, 200)
  assert.match(taskFile.json.content, /solo/)

  const runLog = await callRoute(routes, '/dsh-team-dashboard/pipeline/file?workspaceId=ws-1&path=tasks%2FFS-2001-team%2Fruns%2Frun.md')
  assert.equal(runLog.status, 403)
  const configFile = await callRoute(routes, '/dsh-team-dashboard/pipeline/file?workspaceId=ws-1&path=.dsh%2Fteam.yml')
  assert.equal(configFile.status, 403)
  const missingFile = await callRoute(routes, '/dsh-team-dashboard/pipeline/file?workspaceId=ws-1&path=specs%2Fmissing.md')
  assert.equal(missingFile.status, 404)
  const forbiddenFile = await callRoute(routes, '/dsh-team-dashboard/pipeline/file?workspaceId=ws-1&path=specs%2F0001-demo%2Fspec.md', {
    peer: { principal: { kind: 'user' } },
  })
  assert.equal(forbiddenFile.status, 403)
})

test('AI Pipeline falls back to specs when the team config is missing or invalid', async (t) => {
  const missingRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-pipeline-missing-'))
  t.after(() => fs.rm(missingRoot, { recursive: true, force: true }))
  await writeFile(path.join(missingRoot, 'specs', '0001-demo', 'spec.md'), '---\nid: 0001\nstatus: draft\n---\n# Demo\n')
  const missing = await createEnvironment(missingRoot)
  const missingPipeline = await callRoute(missing.routes, '/dsh-team-dashboard/pipeline?workspaceId=ws-1')
  assert.equal(missingPipeline.status, 200)
  assert.deepEqual(missingPipeline.json.roots, ['specs'])
  assert.equal(missingPipeline.json.configState, 'missing')
  assert.equal(missingPipeline.json.tasks[0].stage, 'G1')

  const invalidRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-pipeline-invalid-'))
  t.after(() => fs.rm(invalidRoot, { recursive: true, force: true }))
  await writeFile(path.join(invalidRoot, '.dsh', 'team.yml'), 'version: 2\nspecs: [broken\n')
  await writeFile(path.join(invalidRoot, 'specs', '0001-demo', 'spec.md'), '---\nid: 0001\nstatus: approved\n---\n# Demo\n')
  const invalid = await createEnvironment(invalidRoot)
  const invalidPipeline = await callRoute(invalid.routes, '/dsh-team-dashboard/pipeline?workspaceId=ws-1')
  assert.equal(invalidPipeline.status, 200)
  assert.deepEqual(invalidPipeline.json.roots, ['specs'])
  assert.equal(invalidPipeline.json.configState, 'invalid')
  assert.ok(invalidPipeline.json.configErrors.length > 0)
  assert.equal(invalidPipeline.json.tasks[0].stage, 'G2')
})

test('owner updates a role model chain through POST and the file is rewritten as v2', async (t) => {
  const root = await tempProject(t)
  const { routes } = await createEnvironment(root)
  const endpoint = '/dsh-team-dashboard/role-models'
  const updated = await callRoute(routes, endpoint, {
    method: 'POST',
    body: {
      workspaceId: 'ws-1',
      role: 'reviewer',
      models: [
        { provider: 'other', model: 'backup' },
        { provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'high' },
      ],
    },
  })
  assert.equal(updated.status, 200)
  assert.equal(updated.json.role, 'reviewer')
  assert.equal(updated.json.models.length, 2)

  const loaded = await loadTeamConfig(root)
  assert.equal(loaded.state, 'ok')
  assert.deepEqual(loaded.config.roles.reviewer.models, [
    { provider: 'other', model: 'backup' },
    { provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'high' },
  ])
  const text = await fs.readFile(path.join(root, '.dsh', 'team.yml'), 'utf8')
  assert.match(text, /^version: 2\n/)
  assert.doesNotMatch(text, /keep me/)

  const after = await callRoute(routes, '/dsh-team-dashboard/team?workspaceId=ws-1')
  assert.deepEqual(after.json.details.reviewer.models.map(item => item.model), ['backup', 'deepseek-flash'])
})

test('rejects unauthorized, malformed and unknown-role updates', async (t) => {
  const root = await tempProject(t)
  const { routes } = await createEnvironment(root)
  const endpoint = '/dsh-team-dashboard/role-models'

  const forbidden = await callRoute(routes, endpoint, {
    method: 'POST',
    peer: { principal: { kind: 'user' } },
    body: { workspaceId: 'ws-1', role: 'reviewer', models: [] },
  })
  assert.equal(forbidden.status, 403)

  const wrongType = await callRoute(routes, endpoint, {
    method: 'POST',
    contentType: 'text/plain',
    body: { workspaceId: 'ws-1', role: 'reviewer', models: [] },
  })
  assert.equal(wrongType.status, 415)

  const unknownRole = await callRoute(routes, endpoint, {
    method: 'POST',
    body: { workspaceId: 'ws-1', role: 'nope', models: [] },
  })
  assert.equal(unknownRole.status, 404)

  const invalidModels = await callRoute(routes, endpoint, {
    method: 'POST',
    body: { workspaceId: 'ws-1', role: 'reviewer', models: [{ provider: 'x' }] },
  })
  assert.equal(invalidModels.status, 400)

  const before = await loadTeamConfig(root)
  assert.deepEqual(before.config.roles.reviewer.models, [{ provider: 'deepseek-official', model: 'deepseek-flash' }])
})

const COMMANDS_CONFIG = `version: 1
commands:
  verify:
    label: "Guardrails"
    command: "make verify"
    timeoutMs: 180000
  quick:
    label: "Quick"
    group: test
    command: "node --version"
`

async function withCommands(root) {
  await writeFile(path.join(root, '.dsh', 'team-commands.yml'), COMMANDS_CONFIG)
  await writeFile(path.join(root, 'Makefile'), 'verify: ## Guardrails\nquick: ## Quick\n')
}

test('serves configured commands and discovered make targets only to the owner', async (t) => {
  const root = await tempProject(t)
  await withCommands(root)
  const { routes } = await createEnvironment(root)
  const response = await callRoute(routes, '/dsh-team-dashboard/commands?workspaceId=ws-1')
  assert.equal(response.status, 200)
  assert.equal(response.json.commandsConfig.state, 'ok')
  assert.deepEqual(response.json.commands.map(command => command.id), ['verify', 'quick'])
  assert.deepEqual(response.json.makeTargets.map(target => target.target), ['verify', 'quick'])
  assert.equal(response.json.shellAvailable, true)
  assert.equal(response.json.active, null)

  const missingShell = await createEnvironment(root, { shell: null })
  const noShell = await callRoute(missingShell.routes, '/dsh-team-dashboard/commands?workspaceId=ws-1')
  assert.equal(noShell.status, 200)
  assert.equal(noShell.json.shellAvailable, false)
  assert.equal(noShell.json.commands.length, 2)
})

test('runs configured commands and make targets and rejects unknown targets before shell', async (t) => {
  const root = await tempProject(t)
  await withCommands(root)
  const shell = makeFakeShell(async () => shellResult())
  const { routes } = await createEnvironment(root, { shell })
  const realRoot = await fs.realpath(root)

  const configured = await callRoute(routes, '/dsh-team-dashboard/commands/run', {
    method: 'POST',
    body: { workspaceId: 'ws-1', id: 'verify' },
  })
  assert.equal(configured.status, 200)
  assert.equal(configured.json.ok, true)
  assert.equal(configured.json.status, 'passed')
  assert.equal(configured.json.kind, 'command')
  assert.equal(configured.json.id, 'verify')
  assert.equal(configured.json.exitCode, 0)
  assert.equal(shell.resolves[0].workdir, realRoot)
  assert.equal(shell.resolves[0].command, 'make verify')
  assert.equal(shell.executes.length, 1)

  const makeTarget = await callRoute(routes, '/dsh-team-dashboard/commands/run', {
    method: 'POST',
    body: { workspaceId: 'ws-1', target: 'quick' },
  })
  assert.equal(makeTarget.status, 200)
  assert.equal(makeTarget.json.kind, 'make')
  assert.equal(makeTarget.json.target, 'quick')
  assert.equal(shell.executes[1].command, 'make --no-print-directory quick')

  const unknownTarget = await callRoute(routes, '/dsh-team-dashboard/commands/run', {
    method: 'POST',
    body: { workspaceId: 'ws-1', target: 'not-a-target; touch /tmp/nope' },
  })
  assert.equal(unknownTarget.status, 404)
  assert.equal(shell.executes.length, 2)
})

test('rejects malformed and unauthorized command requests', async (t) => {
  const root = await tempProject(t)
  await withCommands(root)
  const { routes } = await createEnvironment(root)

  const forbidden = await callRoute(routes, '/dsh-team-dashboard/commands/run', {
    method: 'POST',
    peer: { principal: { kind: 'user' } },
    body: { workspaceId: 'ws-1', id: 'verify' },
  })
  assert.equal(forbidden.status, 403)
  const wrongMethod = await callRoute(routes, '/dsh-team-dashboard/commands/run')
  assert.equal(wrongMethod.status, 405)
  const wrongType = await callRoute(routes, '/dsh-team-dashboard/commands/run', {
    method: 'POST',
    contentType: 'text/plain',
    body: { workspaceId: 'ws-1', id: 'verify' },
  })
  assert.equal(wrongType.status, 415)
  const both = await callRoute(routes, '/dsh-team-dashboard/commands/run', {
    method: 'POST',
    body: { workspaceId: 'ws-1', id: 'verify', target: 'quick' },
  })
  assert.equal(both.status, 400)
  const neither = await callRoute(routes, '/dsh-team-dashboard/commands/run', {
    method: 'POST',
    body: { workspaceId: 'ws-1' },
  })
  assert.equal(neither.status, 400)
  const unknown = await callRoute(routes, '/dsh-team-dashboard/commands/run', {
    method: 'POST',
    body: { workspaceId: 'ws-1', id: 'nope' },
  })
  assert.equal(unknown.status, 404)

  const noShell = await createEnvironment(root, { shell: null })
  const unavailable = await callRoute(noShell.routes, '/dsh-team-dashboard/commands/run', {
    method: 'POST',
    body: { workspaceId: 'ws-1', id: 'verify' },
  })
  assert.equal(unavailable.status, 503)
})

test('locks one active run per workspace and stops it through the route', async (t) => {
  const root = await tempProject(t)
  await withCommands(root)
  let startedResolver
  const started = new Promise(resolve => { startedResolver = resolve })
  const shell = {
    resolve(request) {
      return {
        ...request,
        timeoutMs: 120000,
        stdoutMaxBytes: request.stdoutMaxBytes,
        onExpiry: 'kill',
      }
    },
    async execute(spec) {
      startedResolver(spec)
      return {
        kill() {
          return true
        },
        result() {
          return new Promise(resolve => {
            const finish = () => resolve(shellResult({
              exitCode: null,
              aborted: true,
              stdout: { text: 'stopping', truncated: false },
            }))
            if (spec.signal?.aborted) finish()
            else spec.signal?.addEventListener('abort', finish, { once: true })
          })
        },
      }
    },
  }
  const { routes } = await createEnvironment(root, { shell })
  const first = callRoute(routes, '/dsh-team-dashboard/commands/run', {
    method: 'POST',
    body: { workspaceId: 'ws-1', id: 'verify' },
  })
  await started
  const active = await callRoute(routes, '/dsh-team-dashboard/commands?workspaceId=ws-1')
  assert.equal(active.json.active.id, 'verify')
  const busy = await callRoute(routes, '/dsh-team-dashboard/commands/run', {
    method: 'POST',
    body: { workspaceId: 'ws-1', id: 'quick' },
  })
  assert.equal(busy.status, 409)
  const stopped = await callRoute(routes, '/dsh-team-dashboard/commands/stop', {
    method: 'POST',
    body: { workspaceId: 'ws-1' },
  })
  assert.equal(stopped.status, 200)
  assert.equal(stopped.json.stopped, true)
  const firstResult = await first
  assert.equal(firstResult.status, 200)
  assert.equal(firstResult.json.status, 'stopped')
  assert.equal(firstResult.json.stopped, true)
  const after = await callRoute(routes, '/dsh-team-dashboard/commands?workspaceId=ws-1')
  assert.equal(after.json.active, null)
})

test('exposes configured commands to agent tools and bounds their output', async (t) => {
  const root = await tempProject(t)
  await withCommands(root)
  const longStdout = 'x'.repeat(20000)
  const shell = makeFakeShell(async () => shellResult({
    stdout: { text: longStdout, truncated: false },
    stderr: { text: 'stderr text', truncated: false },
    sandbox: { mode: 'workspace-write', denied: false, runnerFailed: true },
  }))
  const { tools } = await createEnvironment(root, { shell })
  const exec = { agent: { session: {} }, signal: new AbortController().signal }

  const listed = await tools.get('team_commands').execute({}, exec)
  assert.match(listed, /verify \[check\] Guardrails: make verify \(timeout 180000 ms\)/)
  assert.match(listed, /quick \[test\] Quick: node --version/)
  assert.doesNotMatch(listed, /make targets/i)

  const run = await tools.get('team_command').execute({ id: 'verify' }, exec)
  assert.match(run, /Command verify \(command\) passed: exit code 0/)
  assert.match(run, /stdout:/)
  assert.match(run, /\[stdout truncated/)
  assert.match(run, /stderr text/)
  assert.match(run, /sandbox workspace-write, runner failed\./)
  assert.ok(run.length < 13000, `tool output is bounded (${run.length} chars)`)

  await assert.rejects(
    () => tools.get('team_command').execute({ id: 'nope' }, exec),
    /Unknown project command "nope"/,
  )
})

test('registers intake, attachment and run routes and enforces owner-only + 503 without agents', async (t) => {
  const root = await tempProject(t)
  const { routes } = await createEnvironment(root)

  for (const endpoint of [
    '/dsh-team-dashboard/pipeline/intake',
    '/dsh-team-dashboard/pipeline/attachments',
    '/dsh-team-dashboard/pipeline/run',
    '/dsh-team-dashboard/pipeline/runs/stop',
  ]) {
    assert.ok(routes.has(endpoint), endpoint)
    const denied = await callRoute(routes, endpoint, {
      method: 'POST',
      peer: { principal: { kind: 'user' } },
      body: {},
    })
    assert.equal(denied.status, 403)
  }
  const deniedRuns = await callRoute(routes, '/dsh-team-dashboard/pipeline/runs?workspaceId=ws-1', {
    peer: { principal: { kind: 'user' } },
  })
  assert.equal(deniedRuns.status, 403)

  const created = await callRoute(routes, '/dsh-team-dashboard/pipeline/intake', {
    method: 'POST',
    body: {
      workspaceId: 'ws-1',
      ticket: 'FS-5001',
      title: 'Deep research flow',
      mode: 'full',
      taskType: 'feature',
      description: 'Investigate pipeline intake.',
      research: true,
    },
  })
  assert.equal(created.status, 201)
  assert.equal(created.json.task.path, 'tasks/FS-5001-team/input.md')

  const dup = await callRoute(routes, '/dsh-team-dashboard/pipeline/intake', {
    method: 'POST',
    body: { workspaceId: 'ws-1', ticket: 'FS-5001', title: 'Again', mode: 'full' },
  })
  assert.equal(dup.status, 409)

  const attachment = await callRoute(routes, '/dsh-team-dashboard/pipeline/attachments', {
    method: 'POST',
    body: {
      workspaceId: 'ws-1',
      ticket: 'FS-5001',
      name: '../note.txt',
      data: Buffer.from('attachment data').toString('base64'),
    },
  })
  assert.equal(attachment.status, 201)
  assert.equal(attachment.json.attachment.name, 'note.txt')

  const wrongType = await callRoute(routes, '/dsh-team-dashboard/pipeline/intake', {
    method: 'POST',
    contentType: 'text/plain',
    body: {},
  })
  assert.equal(wrongType.status, 415)

  const noAgents = await callRoute(routes, '/dsh-team-dashboard/pipeline/run', {
    method: 'POST',
    body: { workspaceId: 'ws-1', ticket: 'FS-5001', action: 'author' },
  })
  assert.equal(noAgents.status, 503)

  const runs = await callRoute(routes, '/dsh-team-dashboard/pipeline/runs?workspaceId=ws-1')
  assert.equal(runs.status, 200)
  assert.equal(runs.json.agentServiceAvailable, false)
  assert.deepEqual(runs.json.roles, ['author', 'reviewer'])
})

test('runs pipeline role with fake agents service, saves research.md and keeps runs/ closed', async (t) => {
  const root = await tempProject(t)
  await writeFile(path.join(root, '.dsh', 'team.yml'), `${CONFIG}  researcher:
    prompt: prompts/author.md
    models: [{ provider: deepseek-official, model: deepseek-flash }]
`)
  const events = []
  const agents = {
    async create(opts) {
      return {
        agent: {
          id: opts.sessionId,
          followup() {
            events.push({ type: 'assistant/message', data: { content: [{ type: 'text', text: '# Дослідження: FS-5002\n\nOK.' }] } })
          },
          async whenIdle() {},
          cancel() {},
          session: {
            get seq() { return events.length },
            async readEvents() { return [...events] },
          },
        },
        async dispose() {},
      }
    },
  }
  const { routes } = await createEnvironment(root, { agents })

  await callRoute(routes, '/dsh-team-dashboard/pipeline/intake', {
    method: 'POST',
    body: { workspaceId: 'ws-1', ticket: 'FS-5002', title: 'Research run', mode: 'full', research: true },
  })
  const started = await callRoute(routes, '/dsh-team-dashboard/pipeline/run', {
    method: 'POST',
    body: { workspaceId: 'ws-1', ticket: 'FS-5002', action: 'research' },
  })
  assert.equal(started.status, 202)
  assert.equal(started.json.run.role, 'researcher')

  let runs
  for (let i = 0; i < 50; i += 1) {
    runs = await callRoute(routes, '/dsh-team-dashboard/pipeline/runs?workspaceId=ws-1')
    if (runs.json.active.length === 0) break
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  assert.equal(runs.json.active.length, 0)
  assert.equal(runs.json.recent[0].status, 'completed')
  assert.equal(runs.json.recent[0].researchPath, 'tasks/FS-5002-team/research.md')

  const research = await callRoute(routes, '/dsh-team-dashboard/pipeline/file?workspaceId=ws-1&path=tasks%2FFS-5002-team%2Fresearch.md')
  assert.equal(research.status, 200)
  assert.match(research.json.content, /FS-5002/)

  const blockedLog = await callRoute(
    routes,
    `/dsh-team-dashboard/pipeline/file?workspaceId=ws-1&path=${encodeURIComponent(runs.json.recent[0].logPath)}`,
  )
  assert.equal(blockedLog.status, 403)
})
