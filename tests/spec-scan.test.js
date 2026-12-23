import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { scanSpecs } from '../lib/spec-scan.js'

async function tempRoot(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-specs-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  return root
}

async function write(root, relative, content) {
  const target = path.join(root, relative)
  await fs.mkdir(path.dirname(target), { recursive: true })
  await fs.writeFile(target, content, 'utf8')
}

test('scans directory specs, frontmatter files and task progress', async (t) => {
  const root = await tempRoot(t)
  await write(root, 'specs/0001-demo/spec.md', `---
id: "0001"
title: "Demo: comma, title"
status: approved
category: A
---
# Demo heading
`)
  await write(root, 'specs/0001-demo/tasks.md', `- [x] done one
- [ ] todo
- [~] doing
- [X] done two
`)
  await write(root, 'specs/0001-demo/overview.md', `---
id: outline
status: draft
---
# Should be skipped in a spec directory
`)
  await write(root, 'specs/0002-quick.md', `---
id: "0002"
title: "Quick spec"
status: draft
---
# Quick
`)
  await write(root, 'specs/0003-plain/spec.md', '# Plain title\n')
  await write(root, 'specs/README.md', '# Readme\n')
  await write(root, 'specs/_tools/tool.md', `---\nstatus: approved\n---\n`)
  await write(root, 'specs/templates/template.md', `---\nstatus: draft\n---\n`)
  await write(root, 'specs/notes.txt', 'not a spec')

  const result = await scanSpecs(root, ['specs'])
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.roots, ['specs'])
  assert.deepEqual(result.specs.map(spec => spec.path), [
    'specs/0001-demo/spec.md',
    'specs/0002-quick.md',
    'specs/0003-plain/spec.md',
  ])
  const demo = result.specs[0]
  assert.equal(demo.id, '0001')
  assert.equal(demo.title, 'Demo: comma, title')
  assert.equal(demo.status, 'approved')
  assert.equal(demo.category, 'A')
  assert.equal(demo.kind, 'spec')
  assert.deepEqual(demo.tasks, { done: 2, total: 4 })
  const quick = result.specs[1]
  assert.equal(quick.id, '0002')
  assert.equal(quick.status, 'draft')
  assert.equal(quick.kind, 'file')
  const plain = result.specs[2]
  assert.equal(plain.id, '0003-plain')
  assert.equal(plain.title, 'Plain title')
  assert.equal(plain.status, null)
})

test('reports missing roots and refuses paths outside the workspace', async (t) => {
  const root = await tempRoot(t)
  await write(root, 'specs/0001-demo/spec.md', '# Demo\n')
  const missing = await scanSpecs(root, ['missing-root'])
  assert.equal(missing.specs.length, 0)
  assert.match(missing.errors[0], /missing-root/)

  const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-specs-outside-'))
  t.after(() => fs.rm(outside, { recursive: true, force: true }))
  await write(outside, 'spec.md', `---\nid: outside\nstatus: approved\n---\n`)
  const escaped = await scanSpecs(root, ['../' + path.basename(outside)])
  assert.equal(escaped.specs.length, 0)
  assert.match(escaped.errors[0], /missing or outside/)
})

test('skips symlinked spec directories that leave the workspace', async (t) => {
  const root = await tempRoot(t)
  await write(root, 'specs/0001-demo/spec.md', '# In workspace\n')
  const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-team-specs-symlink-'))
  t.after(() => fs.rm(outside, { recursive: true, force: true }))
  await write(outside, 'spec.md', `---\nid: escaped\nstatus: approved\n---\n`)
  await fs.symlink(outside, path.join(root, 'specs', 'linked'))
  const result = await scanSpecs(root, ['specs'])
  assert.deepEqual(result.specs.map(spec => spec.path), ['specs/0001-demo/spec.md'])
})

test('reports when the spec count is truncated at the limit', async (t) => {
  const root = await tempRoot(t)
  for (let index = 0; index < 201; index += 1) {
    const name = String(index).padStart(4, '0') + '-demo'
    await write(root, `specs/${name}/spec.md`, '# Demo\n')
  }
  const result = await scanSpecs(root, ['specs'])
  assert.equal(result.specs.length, 200)
  assert.match(result.errors.join(' '), /Only the first 200 specs were returned/)
})
