import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  TEAM_CONFIG_RELATIVE_PATH,
  TeamConfigError,
  loadTeamConfig,
  normalizeRoleModels,
  normalizeTeamConfig,
  parseTeamYaml,
  serializeTeamConfig,
  writeTeamConfig,
} from '../lib/team-config.js'

const VALID_V1 = `# project roles
version: 1
defaultRole: reviewer
roles:
  author:
    description: "Writes # code safely" # trailing comment
    prompt: agents/roles/author.md
    model: { provider: deepseek-official, model: deepseek-flash }
  reviewer:
    prompt: 'agents/roles/reviewer.md'
    model:
      provider: deepseek-official
      model: deepseek-flash
      reasoningEffort: high
`

const VALID_V2 = `version: 2
defaultRole: author
specs:
  roots: [specs, docs/specs]
roles:
  author:
    description: "Writes, reviews: carefully"
    prompt: agents/roles/author.md
    models: [{ provider: deepseek-official, model: deepseek-flash }, { provider: other, model: backup, reasoningEffort: high }]
  tester:
    prompt: agents/roles/tester.md
    model: { provider: other, model: quick }
  empty:
    prompt: agents/roles/empty.md
    models: []
`

async function tempProject(t, configText, layout = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  if (configText !== undefined) {
    await fs.mkdir(path.join(root, '.dsh'), { recursive: true })
    await fs.writeFile(path.join(root, TEAM_CONFIG_RELATIVE_PATH), configText, 'utf8')
  }
  for (const [relative, content] of Object.entries(layout)) {
    const target = path.join(root, relative)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, content, 'utf8')
  }
  return root
}

test('normalizes v1 configs and keeps the legacy single model as a chain', () => {
  const config = normalizeTeamConfig(parseTeamYaml(VALID_V1))
  assert.deepEqual(config, {
    version: 1,
    defaultRole: 'reviewer',
    specs: { roots: ['specs'] },
    roles: {
      author: {
        name: 'author',
        description: 'Writes # code safely',
        prompt: 'agents/roles/author.md',
        models: [{ provider: 'deepseek-official', model: 'deepseek-flash' }],
      },
      reviewer: {
        name: 'reviewer',
        prompt: 'agents/roles/reviewer.md',
        models: [{ provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'high' }],
      },
    },
  })
})

test('normalizes v2 roles with ordered model chains and spec roots', () => {
  const config = normalizeTeamConfig(parseTeamYaml(VALID_V2))
  assert.equal(config.version, 2)
  assert.deepEqual(config.specs, { roots: ['specs', 'docs/specs'] })
  assert.equal(config.defaultRole, 'author')
  assert.deepEqual(config.roles.author.models, [
    { provider: 'deepseek-official', model: 'deepseek-flash' },
    { provider: 'other', model: 'backup', reasoningEffort: 'high' },
  ])
  assert.deepEqual(config.roles.tester.models, [{ provider: 'other', model: 'quick' }])
  assert.deepEqual(config.roles.empty.models, [])
})

test('rejects unsupported or invalid documents', () => {
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 3\nroles:\n  a:\n    prompt: a.md\n')), /version: 1 or 2/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 1\nroles:\n  a:\n    prompt: a.md\nother: x\n')), /unknown top-level field/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 2\nroles:\n  a:\n    prompt: a.md\nother: x\n')), /unknown top-level field/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 1\nroles:\n  bad role:\n    prompt: a.md\n')), /invalid role name/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 1\nroles:\n  a:\n    prompt: a.md\n    tools: [read]\n')), /unknown field "tools"/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 2\nroles:\n  a:\n    prompt: a.md\n    models: nope\n')), /"models" must be a list/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 2\nroles:\n  a:\n    prompt: a.md\n    models: [nope]\n')), /must be a mapping/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 2\nroles:\n  a:\n    prompt: a.md\n    models: [{ provider: x }]\n')), /requires a non-empty "model"/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 2\nroles:\n  a:\n    prompt: a.md\n    model: { provider: x, model: y }\n    models: [{ provider: x, model: y }]\n')), /cannot set both "model" and "models"/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 2\nroles:\n  a:\n    prompt: a.md\n    models:\n      - provider: x\n        model: y\n')), /unexpected indentation|unsupported YAML feature|expected "key: value"/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 1\ndefaultRole: nope\nroles:\n  a:\n    prompt: a.md\n')), /defaultRole/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 1\nroles: {}\n')), /at least one role/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 1\nroles:\n  a:\n    prompt: ../outside.md\n')), /stay inside/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 1\nroles:\n  a:\n    prompt: /etc/passwd\n')), /must be relative/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 2\nspecs:\n  roots: [/etc]\nroles:\n  a:\n    prompt: a.md\n')), /must be relative/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 2\nspecs:\n  roots: [../outside]\nroles:\n  a:\n    prompt: a.md\n')), /stay inside/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 2\nspecs:\n  roots: [.]\nroles:\n  a:\n    prompt: a.md\n')), /subdirectory/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 2\nspecs:\n  roots: [./]\nroles:\n  a:\n    prompt: a.md\n')), /subdirectory/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 2\nspecs:\n  other: x\nroles:\n  a:\n    prompt: a.md\n')), /specs has unknown field/)
  assert.throws(() => normalizeTeamConfig(parseTeamYaml('version: 1\nroles:\n  a:\n    model: { provider: x }\n')), /requires a string "prompt"/)
})

test('normalizeRoleModels validates the ordered chain', () => {
  assert.deepEqual(normalizeRoleModels([
    { provider: 'p1', model: 'm1' },
    { provider: 'p2', model: 'm2', reasoningEffort: 'high' },
  ], 'role "x"'), [
    { provider: 'p1', model: 'm1' },
    { provider: 'p2', model: 'm2', reasoningEffort: 'high' },
  ])
  assert.throws(() => normalizeRoleModels('nope', 'role "x"'), /must be a list/)
  assert.throws(() => normalizeRoleModels([{ provider: 'p1', model: 'm1', extra: true }], 'role "x"'), /unknown field "extra"/)
  assert.throws(() => normalizeRoleModels([{ provider: '', model: 'm1' }], 'role "x"'), /requires a non-empty "provider"/)
})

test('parser reports line-numbered syntax errors and keeps quoted commas', () => {
  assert.throws(() => parseTeamYaml('version: 2\n\troles: x\n'), /line 2: tabs are not allowed/)
  assert.throws(() => parseTeamYaml('version: 2\nroles:\n  - a\n'), /line 3: expected "key: value"/)
  assert.throws(() => parseTeamYaml('version: 2\nversion: 1\n'), /line 2: duplicate key/)
  assert.throws(() => parseTeamYaml('version: 2\nroles:\n  a:\n    description: |\n      text\n'), /unsupported YAML feature/)
  assert.throws(() => parseTeamYaml(''), /file is empty/)
  assert.deepEqual(parseTeamYaml('version: 2\ntitle: "a, b: c"\n'), { version: '2', title: 'a, b: c' })
})

test('serializes to canonical v2 and round-trips through the parser', () => {
  const config = normalizeTeamConfig(parseTeamYaml(VALID_V2))
  const text = serializeTeamConfig(config)
  assert.match(text, /^version: 2\n/)
  assert.match(text, /specs:\n  roots: \["specs", "docs\/specs"\]/)
  assert.match(text, /models: \[\{ provider: "deepseek-official", model: "deepseek-flash" \}, \{ provider: "other", model: "backup", reasoningEffort: "high" \}\]/)
  const again = normalizeTeamConfig(parseTeamYaml(text))
  assert.deepEqual(again, config)
})

test('loadTeamConfig distinguishes missing, valid and invalid projects', async (t) => {
  const missing = await tempProject(t)
  assert.deepEqual(await loadTeamConfig(missing), {
    state: 'missing',
    filePath: path.join(missing, TEAM_CONFIG_RELATIVE_PATH),
    config: null,
    errors: [],
  })

  const valid = await tempProject(t, VALID_V1)
  const loaded = await loadTeamConfig(valid)
  assert.equal(loaded.state, 'ok')
  assert.equal(loaded.config.roles.author.models[0].model, 'deepseek-flash')

  const invalid = await tempProject(t, 'version: 1\nroles: []\n')
  const broken = await loadTeamConfig(invalid)
  assert.equal(broken.state, 'invalid')
  assert.match(broken.errors[0], /roles/)

  const tooLarge = await tempProject(t, 'x'.repeat(256 * 1024 + 1))
  const sized = await loadTeamConfig(tooLarge)
  assert.equal(sized.state, 'invalid')
  assert.match(sized.errors[0], /larger than/)
})

test('two projects resolve their own roles', async (t) => {
  const one = await tempProject(t, VALID_V1)
  const two = await tempProject(t, `version: 1\nroles:\n  tester:\n    prompt: agents/roles/tester.md\n`)
  const first = await loadTeamConfig(one)
  const second = await loadTeamConfig(two)
  assert.deepEqual(Object.keys(first.config.roles), ['author', 'reviewer'])
  assert.deepEqual(Object.keys(second.config.roles), ['tester'])
})

test('writeTeamConfig writes an atomic canonical v2 file', async (t) => {
  const root = await tempProject(t)
  const config = normalizeTeamConfig(parseTeamYaml(VALID_V2))
  const written = await writeTeamConfig(root, config)
  assert.equal(written, path.join(root, TEAM_CONFIG_RELATIVE_PATH))
  const loaded = await loadTeamConfig(root)
  assert.equal(loaded.state, 'ok')
  assert.deepEqual(loaded.config, config)
  const entries = await fs.readdir(path.dirname(written))
  assert.deepEqual(entries, ['team.yml'])
})

test('a config symlink cannot escape the project', async (t) => {
  const outsideDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-outside-'))
  t.after(() => fs.rm(outsideDir, { recursive: true, force: true }))
  const outside = path.join(outsideDir, 'team.yml')
  await fs.writeFile(outside, VALID_V1, 'utf8')
  const root = await tempProject(t)
  await fs.mkdir(path.join(root, '.dsh'), { recursive: true })
  await fs.symlink(outside, path.join(root, TEAM_CONFIG_RELATIVE_PATH))
  const loaded = await loadTeamConfig(root)
  assert.equal(loaded.state, 'invalid')
  assert.match(loaded.errors[0], /must stay inside the project/)
})

test('config errors are TeamConfigError instances with readable messages', () => {
  try {
    normalizeTeamConfig(parseTeamYaml('version: 1\nroles:\n  a:\n    description: missing prompt\n'))
    assert.fail('expected an error')
  } catch (error) {
    assert.ok(error instanceof TeamConfigError)
    assert.match(error.message, /requires a string "prompt"/)
  }
})
