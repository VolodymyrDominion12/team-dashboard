/**
 * Sequential role attempts with ordered model fallback. The runner owns only
 * the retry loop; creating/disposing children and reading failure facts stay
 * injectable so the loop can be tested without a live model provider.
 */

import { formatModelRoute } from './team-config.js'

const FALLBACK_CODES = new Set([
  'RATE_LIMIT',
  'QUOTA',
  'ACCOUNT_QUOTA',
  'AUTH',
  'MISSING_CREDENTIAL',
  'INVALID_CREDENTIAL',
  'ACCOUNT_SIGN_IN_REQUIRED',
  'ACCOUNT_TOKEN_INVALID',
  'SERVER',
  'TIMEOUT',
  'TRANSPORT',
  'STREAM_CLOSED',
  'EMPTY_RESPONSE',
  'MALFORMED_RESPONSE',
  'INVALID_RESPONSE',
  'NO_ADAPTER',
  'UNKNOWN_MODEL',
  'MODEL_UNSUPPORTED',
  'PI_AI_ERROR',
])

/**
 * @param {unknown} code
 * @returns {boolean}
 */
export function isFallbackFailureCode(code) {
  if (typeof code !== 'string') return false
  return FALLBACK_CODES.has(code) || code === 'HTTP_429' || /^HTTP_5\d\d$/.test(code)
}

/**
 * @param {unknown} error
 * @returns {string | undefined}
 */
function errorCode(error) {
  return error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : undefined
}

/**
 * @param {unknown} error
 * @returns {string}
 */
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * @param {{ source: string, agentOptions?: { provider: string, model: string, reasoningEffort?: string } }} candidate
 * @returns {{ source: string, model?: string }}
 */
function attemptHead(candidate) {
  const options = candidate.agentOptions
  return {
    source: candidate.source,
    ...(options === undefined ? {} : { model: formatModelRoute(options) }),
  }
}

/**
 * @typedef {{
 *   source: string,
 *   agentOptions?: { provider: string, model: string, reasoningEffort?: string },
 *   attempts: { source: string, model?: string, status: string, code?: string, message?: string }[],
 *   result?: any,
 *   failure?: any,
 *   error?: unknown
 * }} RoleAttemptRun
 */

/**
 * Run at most one child per candidate route until one completes. A start or
 * result failure is retried on the next candidate only when its code belongs
 * to the fallback set.
 * @param {{
 *   candidates: { source: string, agentOptions?: { provider: string, model: string, reasoningEffort?: string } }[],
 *   signal?: AbortSignal,
 *   startAttempt: (candidate: any) => Promise<{
 *     childId: string,
 *     result: Promise<{ stopReason: string, output?: unknown, diagnostic?: string }>,
 *     dispose?: () => Promise<void>
 *   }>,
 *   failureCodeOf: (childId: string) => Promise<string | undefined> | string | undefined,
 *   onAttempt?: (attempt: { source: string, model?: string, status: string, code?: string, message?: string }) => void,
 * }} options
 * @returns {Promise<RoleAttemptRun & { ok: boolean }>}
 */
export async function runRoleAttempts(options) {
  const { candidates, signal, startAttempt, failureCodeOf, onAttempt } = options
  /** @type {RoleAttemptRun['attempts']} */
  const attempts = []
  if (!Array.isArray(candidates) || candidates.length === 0) {
    return { ok: false, attempts, failure: { message: 'No allowed model route is configured for this role' } }
  }
  for (const candidate of candidates) {
    if (signal?.aborted) {
      return {
        ok: false,
        attempts,
        failure: { code: 'ABORTED', message: 'Role run aborted' },
      }
    }
    let started
    try {
      started = await startAttempt(candidate)
    } catch (error) {
      const code = errorCode(error)
      const attempt = {
        ...attemptHead(candidate),
        status: 'error',
        ...(code === undefined ? {} : { code }),
        message: errorMessage(error),
      }
      attempts.push(attempt)
      if (typeof onAttempt === 'function') onAttempt(attempt)
      if (isFallbackFailureCode(code)) continue
      return { ok: false, attempts, failure: attempt, error }
    }
    if (started === null || typeof started !== 'object' || typeof started.result?.then !== 'function') {
      return {
        ok: false,
        attempts,
        failure: { ...attemptHead(candidate), message: 'Subagent start returned no result promise' },
      }
    }
    let result
    try {
      result = await started.result
    } catch (error) {
      const code = errorCode(error)
      const attempt = {
        ...attemptHead(candidate),
        status: 'error',
        ...(code === undefined ? {} : { code }),
        message: errorMessage(error),
      }
      attempts.push(attempt)
      if (typeof onAttempt === 'function') onAttempt(attempt)
      try {
        await started.dispose?.()
      } catch {
        // The result error is the failure this attempt reports.
      }
      if (isFallbackFailureCode(code)) continue
      return { ok: false, attempts, failure: attempt, error }
    }
    let failureCode
    if (result.stopReason === 'error') {
      try {
        failureCode = await failureCodeOf(started.childId)
      } catch {
        failureCode = undefined
      }
    }
    const attempt = {
      ...attemptHead(candidate),
      status: result.stopReason,
      ...(failureCode === undefined ? {} : { code: failureCode }),
      ...(typeof result.diagnostic === 'string' && result.diagnostic !== ''
        ? { message: result.diagnostic }
        : {}),
    }
    attempts.push(attempt)
    if (typeof onAttempt === 'function') onAttempt(attempt)
    try {
      await started.dispose?.()
    } catch {
      // Disposing a settled attempt must not replace its outcome.
    }
    if (result.stopReason === 'completed') {
      return { ok: true, attempts, result, candidate }
    }
    if (result.stopReason === 'error' && isFallbackFailureCode(failureCode)) continue
    return { ok: false, attempts, failure: attempt, result, candidate }
  }
  const failure = attempts[attempts.length - 1] ?? { message: 'All model attempts failed' }
  return { ok: false, attempts, failure }
}
