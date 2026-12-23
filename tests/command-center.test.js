import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { CommandCenterError, createCommandCenter } from '../lib/command-center.js'

async function tempProject(t, { commands = true, makefile = true } = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-command-center-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  if (commands) {
    await fs.mkdir(path.join(root, '.dsh'), { recursive: true })
    await fs.writeFile(path.join(root, '.dsh', 'team-commands.yml'), `version: 1
commands:
  verify:
    label: "Guardrails"
    command: "make verify"
    timeoutMs: 900000
  quick:
    label: "Quick command"
    group: test
    command: "node --version"
    timeoutMs: 5000
`, 'utf8')
  }
  if (makefile) {
    await fs.writeFile(path.join(root, 'Makefile'), 'verify: ## Guardrails\nquick: ## Quick\n', 'utf8')
  }
  return root
}

function immediateShell(resultFactory) {
  const resolves = []
  const executes = []
  return {
    resolves,
    executes,
    resolve(request) {
      resolves.push(request)
      return {
        ...request,
        workdir: request.workdir,
        timeoutMs: Math.min(request.timeoutMs, 600000),
        stdoutMaxBytes: request.stdoutMaxBytes,
        onExpiry: request.onExpiry,
        signal: request.signal,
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

function result(overrides = {}) {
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

test('lists configured commands, make targets and shell availability', async (t) => {
  const root = await tempProject(t)
  const shell = immediateShell(async () => result())
  const center = createCommandCenter({ getShell: () => shell })
  const listing = await center.list(root)
  assert.equal(listing.commandsConfig.state, 'ok')
  assert.deepEqual(listing.commands.map(command => command.id), ['verify', 'quick'])
  assert.equal(listing.makefile.state, 'ok')
  assert.deepEqual(listing.makeTargets.map(target => target.target), ['verify', 'quick'])
  assert.equal(listing.active, null)
  assert.equal(listing.shellAvailable, true)

  const noShell = createCommandCenter({ getShell: () => undefined })
  assert.equal((await noShell.list(root)).shellAvailable, false)
})

test('runs a configured command with workdir, effective timeout and result fields', async (t) => {
  const root = await tempProject(t)
  const realRoot = await fs.realpath(root)
  const shell = immediateShell(async () => result())
  const center = createCommandCenter({ getShell: () => shell })
  const run = await center.runConfigured({ directory: root, id: 'verify' })
  assert.equal(run.ok, true)
  assert.equal(run.status, 'passed')
  assert.equal(run.kind, 'command')
  assert.equal(run.id, 'verify')
  assert.equal(run.label, 'Guardrails')
  assert.equal(run.exitCode, 0)
  assert.equal(run.timeoutMs, 600000)
  assert.equal(shell.resolves[0].workdir, realRoot)
  assert.equal(shell.resolves[0].command, 'make verify')
  assert.equal(shell.resolves[0].timeoutMs, 900000)
  assert.equal(shell.executes[0].stdoutMaxBytes, 128 * 1024)
})

test('runs only discovered make targets and uses make without extra shell interpolation', async (t) => {
  const root = await tempProject(t)
  const shell = immediateShell(async () => result({ exitCode: 1 }))
  const center = createCommandCenter({ getShell: () => shell })
  const run = await center.runMakeTarget({ directory: root, target: 'verify' })
  assert.equal(run.kind, 'make')
  assert.equal(run.status, 'failed')
  assert.equal(run.exitCode, 1)
  assert.equal(shell.executes[0].command, 'make --no-print-directory verify')
  assert.equal(shell.resolves[0].timeoutMs, 120000)

  await assert.rejects(
    () => center.runMakeTarget({ directory: root, target: 'not-a-target; done' }),
    error => error instanceof CommandCenterError && error.status === 404,
  )
  assert.equal(shell.executes.length, 1)
})

test('maps timed-out, aborted and sandbox results', async (t) => {
  const root = await tempProject(t)
  let next = {
    exitCode: null,
    timedOut: true,
    aborted: false,
    sandbox: { mode: 'workspace-write', denied: true },
  }
  const shell = immediateShell(async () => result(next))
  const center = createCommandCenter({ getShell: () => shell })
  const timed = await center.runConfigured({ directory: root, id: 'quick' })
  assert.equal(timed.status, 'timed-out')
  assert.equal(timed.ok, false)
  assert.equal(timed.sandbox.denied, true)

  next = { exitCode: null, timedOut: false, aborted: true }
  const aborted = await center.runConfigured({ directory: root, id: 'quick' })
  assert.equal(aborted.status, 'aborted')
})

test('rejects missing shell, invalid config and unknown command with typed errors', async (t) => {
  const root = await tempProject(t)
  const noShell = createCommandCenter({ getShell: () => undefined })
  await assert.rejects(
    () => noShell.runConfigured({ directory: root, id: 'verify' }),
    error => error instanceof CommandCenterError && error.status === 503,
  )

  const invalidRoot = await tempProject(t, { commands: false, makefile: false })
  await fs.mkdir(path.join(invalidRoot, '.dsh'), { recursive: true })
  await fs.writeFile(path.join(invalidRoot, '.dsh', 'team-commands.yml'), 'version: 1\ncommands: []\n', 'utf8')
  const center = createCommandCenter({ getShell: () => immediateShell(async () => result()) })
  await assert.rejects(
    () => center.runConfigured({ directory: invalidRoot, id: 'verify' }),
    error => error instanceof CommandCenterError && error.status === 400,
  )

  await assert.rejects(
    () => center.runConfigured({ directory: root, id: 'nope' }),
    error => error instanceof CommandCenterError && error.status === 404,
  )
})

test('holds one active run per workspace and stops it through the controller', async (t) => {
  const root = await tempProject(t)
  let startedResolver
  const started = new Promise(resolve => { startedResolver = resolve })
  const shell = {
    resolve(request) {
      return { ...request, timeoutMs: 120000, stdoutMaxBytes: request.stdoutMaxBytes, onExpiry: 'kill' }
    },
    async execute(spec) {
      startedResolver(spec)
      return {
        kill() {
          return true
        },
        result() {
          return new Promise(resolve => {
            const finish = () => resolve(result({ exitCode: null, aborted: true, stdout: { text: 'stopping', truncated: false } }))
            if (spec.signal?.aborted) finish()
            else spec.signal?.addEventListener('abort', finish, { once: true })
          })
        },
      }
    },
  }
  const center = createCommandCenter({ getShell: () => shell })
  const firstRun = center.runConfigured({ directory: root, id: 'verify' })
  await started
  const activeListing = await center.list(root)
  assert.equal(activeListing.active.id, 'verify')
  assert.equal(activeListing.active.kind, 'command')

  await assert.rejects(
    () => center.runConfigured({ directory: root, id: 'quick' }),
    error => error instanceof CommandCenterError && error.status === 409,
  )
  assert.equal(await center.stop(root), true)
  const stopped = await firstRun
  assert.equal(stopped.status, 'stopped')
  assert.equal(stopped.stopped, true)
  assert.equal((await center.list(root)).active, null)
  assert.equal(await center.stop(root), false)
})

test('aborts a run through the caller signal without marking it owner-stopped', async (t) => {
  const root = await tempProject(t)
  let startedResolver
  const started = new Promise(resolve => { startedResolver = resolve })
  const shell = {
    resolve(request) {
      return { ...request, timeoutMs: 120000, stdoutMaxBytes: request.stdoutMaxBytes, onExpiry: 'kill' }
    },
    async execute(spec) {
      startedResolver(spec)
      return {
        kill() { return true },
        result() {
          return new Promise(resolve => {
            const finish = () => resolve(result({ exitCode: null, aborted: true, stdout: { text: '', truncated: false } }))
            if (spec.signal?.aborted) finish()
            else spec.signal?.addEventListener('abort', finish, { once: true })
          })
        },
      }
    },
  }
  const center = createCommandCenter({ getShell: () => shell })
  const controller = new AbortController()
  const pending = center.runConfigured({ directory: root, id: 'verify', signal: controller.signal })
  await started
  controller.abort()
  const run = await pending
  assert.equal(run.status, 'aborted')
  assert.equal(run.stopped, false)
})

test('classifies cancellation before process publication as aborted', async (t) => {
  const root = await tempProject(t)
  let startedResolver
  const started = new Promise(resolve => { startedResolver = resolve })
  const shell = {
    resolve(request) {
      return { ...request, timeoutMs: 120000, stdoutMaxBytes: request.stdoutMaxBytes, onExpiry: 'kill' }
    },
    async execute(spec) {
      startedResolver(spec)
      return await new Promise((resolve, reject) => {
        const fail = () => {
          const error = new Error('cancelled before publication')
          error.code = 'ABORTED'
          reject(error)
        }
        if (spec.signal?.aborted) fail()
        else spec.signal?.addEventListener('abort', fail, { once: true })
      })
    },
  }
  const center = createCommandCenter({ getShell: () => shell })
  const controller = new AbortController()
  const pending = center.runConfigured({ directory: root, id: 'verify', signal: controller.signal })
  await started
  controller.abort()
  const run = await pending
  assert.equal(run.status, 'aborted')
  assert.equal(run.ok, false)
  assert.equal(run.stopped, false)
  assert.equal(run.exitCode, null)
})

test('stop waits briefly for a run that is still being registered', async (t) => {
  const root = await tempProject(t)
  const shell = {
    resolve(request) {
      return { ...request, timeoutMs: 120000, stdoutMaxBytes: request.stdoutMaxBytes, onExpiry: 'kill' }
    },
    async execute(spec) {
      return {
        kill() {
          return true
        },
        result() {
          return new Promise(resolve => {
            const finish = () => resolve(result({ exitCode: null, aborted: true }))
            if (spec.signal?.aborted) finish()
            else spec.signal?.addEventListener('abort', finish, { once: true })
          })
        },
      }
    },
  }
  const center = createCommandCenter({ getShell: () => shell })
  const stopPromise = center.stop(root, { waitMs: 500 })
  await new Promise(resolve => setTimeout(resolve, 50))
  const runPromise = center.runConfigured({ directory: root, id: 'verify' })
  const [stopped, run] = await Promise.all([stopPromise, runPromise])
  assert.equal(stopped, true)
  assert.equal(run.status, 'stopped')
})
