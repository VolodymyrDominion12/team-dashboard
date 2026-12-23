import test from 'node:test'
import assert from 'node:assert/strict'
import { isFallbackFailureCode, runRoleAttempts } from '../lib/role-run.js'

const CANDIDATE_A = { source: 'role', agentOptions: { provider: 'p1', model: 'm1' } }
const CANDIDATE_B = { source: 'role', agentOptions: { provider: 'p2', model: 'm2' } }

function failed(code) {
  const error = new Error(`failed: ${code}`)
  error.code = code
  return error
}

test('identifies provider-limit and availability failure codes', () => {
  for (const code of ['RATE_LIMIT', 'QUOTA', 'ACCOUNT_QUOTA', 'AUTH', 'MISSING_CREDENTIAL', 'TIMEOUT', 'TRANSPORT', 'HTTP_429', 'HTTP_503', 'NO_ADAPTER']) {
    assert.equal(isFallbackFailureCode(code), true, code)
  }
  for (const code of ['ABORTED', 'INVALID_REQUEST', 'CONTENT_REFUSED', undefined, null]) {
    assert.equal(isFallbackFailureCode(code), false, String(code))
  }
})

test('runs only the first candidate when it succeeds', async () => {
  const disposed = []
  const run = await runRoleAttempts({
    candidates: [CANDIDATE_A, CANDIDATE_B],
    startAttempt: async (candidate) => ({
      childId: 'child-1',
      result: Promise.resolve({ stopReason: 'completed', output: [{ type: 'text', text: 'ok' }] }),
      dispose: async () => { disposed.push(candidate.agentOptions.provider) },
    }),
    failureCodeOf: () => undefined,
  })
  assert.equal(run.ok, true)
  assert.equal(run.attempts.length, 1)
  assert.equal(run.attempts[0].status, 'completed')
  assert.equal(run.attempts[0].model, 'p1/m1')
  assert.deepEqual(disposed, ['p1'])
})

test('falls back to the next candidate after a rate-limit error', async () => {
  let attempt = 0
  const disposed = []
  const failures = new Map([['child-1', 'RATE_LIMIT']])
  const run = await runRoleAttempts({
    candidates: [CANDIDATE_A, CANDIDATE_B],
    startAttempt: async () => {
      attempt += 1
      const id = `child-${attempt}`
      return {
        childId: id,
        result: Promise.resolve(attempt === 1
          ? { stopReason: 'error', diagnostic: 'rate limited' }
          : { stopReason: 'completed', output: [{ type: 'text', text: 'recovered' }] }),
        dispose: async () => { disposed.push(id) },
      }
    },
    failureCodeOf: id => failures.get(id),
  })
  assert.equal(run.ok, true)
  assert.equal(run.attempts.length, 2)
  assert.equal(run.attempts[0].status, 'error')
  assert.equal(run.attempts[0].code, 'RATE_LIMIT')
  assert.equal(run.attempts[1].status, 'completed')
  assert.equal(run.result.output[0].text, 'recovered')
  assert.deepEqual(disposed, ['child-1', 'child-2'])
})

test('does not fall back after an unrelated error', async () => {
  let calls = 0
  const run = await runRoleAttempts({
    candidates: [CANDIDATE_A, CANDIDATE_B],
    startAttempt: async () => {
      calls += 1
      return {
        childId: 'child-1',
        result: Promise.resolve({ stopReason: 'error', diagnostic: 'bad request' }),
        dispose: async () => {},
      }
    },
    failureCodeOf: () => 'INVALID_REQUEST',
  })
  assert.equal(run.ok, false)
  assert.equal(calls, 1)
  assert.equal(run.attempts.length, 1)
  assert.equal(run.attempts[0].code, 'INVALID_REQUEST')
})

test('falls back when starting an attempt throws a provider error', async () => {
  let calls = 0
  const run = await runRoleAttempts({
    candidates: [CANDIDATE_A, CANDIDATE_B],
    startAttempt: async () => {
      calls += 1
      if (calls === 1) throw failed('NO_ADAPTER')
      return {
        childId: 'child-2',
        result: Promise.resolve({ stopReason: 'completed' }),
        dispose: async () => {},
      }
    },
    failureCodeOf: () => undefined,
  })
  assert.equal(run.ok, true)
  assert.equal(run.attempts.length, 2)
  assert.equal(run.attempts[0].code, 'NO_ADAPTER')
  assert.equal(run.attempts[1].status, 'completed')
})

test('reports failure when every candidate fails', async () => {
  const run = await runRoleAttempts({
    candidates: [CANDIDATE_A, CANDIDATE_B],
    startAttempt: async (candidate) => ({
      childId: candidate.agentOptions.provider,
      result: Promise.resolve({ stopReason: 'error' }),
      dispose: async () => {},
    }),
    failureCodeOf: () => 'RATE_LIMIT',
  })
  assert.equal(run.ok, false)
  assert.equal(run.attempts.length, 2)
  assert.equal(run.attempts[0].code, 'RATE_LIMIT')
  assert.equal(run.failure.code, 'RATE_LIMIT')
})

test('stops before starting when the signal is already aborted', async () => {
  const controller = new AbortController()
  controller.abort()
  let calls = 0
  const run = await runRoleAttempts({
    candidates: [CANDIDATE_A],
    signal: controller.signal,
    startAttempt: async () => {
      calls += 1
      return { childId: 'x', result: Promise.resolve({ stopReason: 'completed' }) }
    },
    failureCodeOf: () => undefined,
  })
  assert.equal(run.ok, false)
  assert.equal(calls, 0)
  assert.equal(run.failure.code, 'ABORTED')
})
