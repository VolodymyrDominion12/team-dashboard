import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { MAX_MAKEFILE_BYTES, loadMakefileTargets, parseMakefileTargets } from '../lib/makefile.js'

async function tempProject(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-makefile-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  return root
}

async function write(root, name, content) {
  await fs.writeFile(path.join(root, name), content, 'utf8')
}

test('parses public targets with ## descriptions and ignores the rest', () => {
  const result = parseMakefileTargets(`# comment
.PHONY: verify test
verify: ## Guardrails
test: deps ## Run tests
dup: ## First description
dup: ## Second description
no-description: deps
private-no-description:
var := value ## not a target
var2: = value
pattern%: ## not a public target
  recipe: ## not a target
README.md: ## docs target
`)
  assert.deepEqual(result, {
    targets: [
      { target: 'verify', description: 'Guardrails' },
      { target: 'test', description: 'Run tests' },
      { target: 'dup', description: 'First description' },
      { target: 'README.md', description: 'docs target' },
    ],
    truncated: false,
  })
})

test('caps described targets and reports truncation', () => {
  const lines = []
  for (let index = 0; index < 201; index += 1) lines.push(`target-${index}: ## Target ${index}`)
  const result = parseMakefileTargets(lines.join('\n'))
  assert.equal(result.targets.length, 200)
  assert.equal(result.targets[199].target, 'target-199')
  assert.equal(result.truncated, true)
})

test('loads the first makefile candidate and reports missing/invalid states', async (t) => {
  const missing = await tempProject(t)
  assert.deepEqual(await loadMakefileTargets(missing), {
    state: 'missing',
    filePath: null,
    targets: [],
    truncated: false,
    errors: [],
  })

  const valid = await tempProject(t)
  await write(valid, 'Makefile', 'verify: ## Guardrails\n')
  const loaded = await loadMakefileTargets(valid)
  assert.equal(loaded.state, 'ok')
  assert.equal(loaded.filePath, path.join(valid, 'Makefile'))
  assert.deepEqual(loaded.targets, [{ target: 'verify', description: 'Guardrails' }])

  const both = await tempProject(t)
  await write(both, 'Makefile', 'from-makefile: ## lower priority\n')
  await write(both, 'GNUmakefile', 'from-gnu: ## higher priority\n')
  const chosen = await loadMakefileTargets(both)
  assert.deepEqual(chosen.targets, [{ target: 'from-gnu', description: 'higher priority' }])
})

test('refuses oversized or escaping makefiles', async (t) => {
  const large = await tempProject(t)
  await write(large, 'Makefile', '#'.repeat(MAX_MAKEFILE_BYTES + 1))
  const loaded = await loadMakefileTargets(large)
  assert.equal(loaded.state, 'invalid')
  assert.match(loaded.errors[0], /larger than/)

  const outsideDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-makefile-outside-'))
  t.after(() => fs.rm(outsideDir, { recursive: true, force: true }))
  const outside = path.join(outsideDir, 'Makefile')
  await fs.writeFile(outside, 'escape: ## outside\n', 'utf8')
  const root = await tempProject(t)
  await fs.symlink(outside, path.join(root, 'Makefile'))
  const escaped = await loadMakefileTargets(root)
  assert.equal(escaped.state, 'invalid')
  assert.match(escaped.errors[0], /must stay inside the project/)
})
