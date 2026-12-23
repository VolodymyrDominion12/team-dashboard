import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { parseTeamYaml } from '../lib/team-config.js'
import {
  COMMANDS_CONFIG_RELATIVE_PATH,
  MAX_COMMANDS_CONFIG_BYTES,
  loadCommandsConfig,
  normalizeCommandsConfig,
} from '../lib/commands-config.js'

const VALID = `version: 1
commands:
  verify:
    command: "make verify"
  test-dashboard:
    label: "Dashboard tests"
    group: test
    command: make test-dashboard
    timeoutMs: 600000
    description: "Runs the dashboard suite."
  infra-status:
    label: "Infra status"
    group: infra
    command: make infra-status
`

async function tempProject(t, configText) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-commands-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  if (configText !== undefined) {
    await fs.mkdir(path.join(root, '.dsh'), { recursive: true })
    await fs.writeFile(path.join(root, COMMANDS_CONFIG_RELATIVE_PATH), configText, 'utf8')
  }
  return root
}

test('normalizes the commands config with defaults and groups', () => {
  const config = normalizeCommandsConfig(parseTeamYaml(VALID))
  assert.deepEqual(config, {
    version: 1,
    commands: [
      {
        id: 'verify',
        label: 'verify',
        group: 'check',
        command: 'make verify',
        timeoutMs: 120000,
      },
      {
        id: 'test-dashboard',
        label: 'Dashboard tests',
        group: 'test',
        command: 'make test-dashboard',
        timeoutMs: 600000,
        description: 'Runs the dashboard suite.',
      },
      {
        id: 'infra-status',
        label: 'Infra status',
        group: 'infra',
        command: 'make infra-status',
        timeoutMs: 120000,
      },
    ],
  })
})

test('rejects invalid command documents', () => {
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml('version: 2\ncommands:\n  a:\n    command: x\n')), /version: 1/)
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml('version: 1\ncommands:\n  a:\n    command: x\nother: y\n')), /unknown top-level field/)
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml('version: 1\n')), /requires a "commands" mapping/)
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml('version: 1\ncommands: {}\n')), /at least one command/)
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml('version: 1\ncommands:\n  bad id:\n    command: x\n')), /invalid command id/)
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml('version: 1\ncommands:\n  a:\n    command: x\n    extra: y\n')), /unknown field "extra"/)
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml('version: 1\ncommands:\n  a:\n    command: ""\n')), /must not be empty/)
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml('version: 1\ncommands:\n  a:\n    command: "x\u0000y"\n')), /NUL/)
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml('version: 1\ncommands:\n  a:\n    command: x\n    group: other\n')), /invalid "group"/)
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml('version: 1\ncommands:\n  a:\n    command: x\n    timeoutMs: 999\n')), /between 1000 and 3600000/)
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml('version: 1\ncommands:\n  a:\n    command: x\n    timeoutMs: 3600001\n')), /between 1000 and 3600000/)
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml('version: 1\ncommands:\n  a:\n    command: x\n    timeoutMs: 1.5\n')), /integer number of milliseconds/)
  assert.throws(() => normalizeCommandsConfig(parseTeamYaml(`version: 1\ncommands:\n  a:\n    command: ${'x'.repeat(4097)}\n`)), /longer than 4096/)
  assert.throws(() => normalizeCommandsConfig({ version: '1', commands: { a: { command: 'x', label: 5 } } }), /non-string "label"/)
})

test('loadCommandsConfig reports missing, valid and invalid projects', async (t) => {
  const missing = await tempProject(t)
  assert.deepEqual(await loadCommandsConfig(missing), {
    state: 'missing',
    filePath: path.join(missing, COMMANDS_CONFIG_RELATIVE_PATH),
    config: { version: 1, commands: [] },
    errors: [],
  })

  const valid = await tempProject(t, VALID)
  const loaded = await loadCommandsConfig(valid)
  assert.equal(loaded.state, 'ok')
  assert.deepEqual(loaded.config.commands.map(command => command.id), ['verify', 'test-dashboard', 'infra-status'])

  const invalid = await tempProject(t, 'version: 1\ncommands: []\n')
  const broken = await loadCommandsConfig(invalid)
  assert.equal(broken.state, 'invalid')
  assert.match(broken.errors[0], /commands/)

  const tooLarge = await tempProject(t, 'x'.repeat(MAX_COMMANDS_CONFIG_BYTES + 1))
  const sized = await loadCommandsConfig(tooLarge)
  assert.equal(sized.state, 'invalid')
  assert.match(sized.errors[0], /larger than/)
})

test('loadCommandsConfig keeps YAML errors labelled for the commands file', async (t) => {
  const root = await tempProject(t, 'version: 1\ncommands:\n  a:\n    command: "unterminated\n')
  const loaded = await loadCommandsConfig(root)
  assert.equal(loaded.state, 'invalid')
  assert.match(loaded.errors[0], /\.dsh\/team-commands\.yml line/)
  assert.doesNotMatch(loaded.errors[0], /\.dsh\/team\.yml line/)
})

test('a commands config symlink cannot escape the project', async (t) => {
  const outsideDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-commands-outside-'))
  t.after(() => fs.rm(outsideDir, { recursive: true, force: true }))
  const outside = path.join(outsideDir, 'team-commands.yml')
  await fs.writeFile(outside, VALID, 'utf8')
  const root = await tempProject(t)
  await fs.mkdir(path.join(root, '.dsh'), { recursive: true })
  await fs.symlink(outside, path.join(root, COMMANDS_CONFIG_RELATIVE_PATH))
  const loaded = await loadCommandsConfig(root)
  assert.equal(loaded.state, 'invalid')
  assert.match(loaded.errors[0], /must stay inside the project/)
})
