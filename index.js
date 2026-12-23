/**
 * Host half of the Team dashboard bundle: project role discovery, role
 * subagent spawning/running with model fallback, model catalog and spec
 * discovery, plus the owner-only data routes for the Web page.
 */

import crypto from 'node:crypto'
import {
  DEFAULT_SPEC_ROOTS,
  TEAM_CONFIG_RELATIVE_PATH,
  buildRolePrompt,
  describeProjectRoles,
  formatModelRoute,
  formatRoleList,
  loadTeamConfig,
  normalizeRoleModels,
  planRoleRoutes,
  readRolePrompt,
  writeTeamConfig,
} from './lib/team-config.js'
import { scanSpecs } from './lib/spec-scan.js'
import { runRoleAttempts } from './lib/role-run.js'
import { createCommandCenter } from './lib/command-center.js'
import { discoverPipeline, readPipelineFile } from './lib/pipeline.js'
import {
  MAX_ATTACHMENT_JSON_BYTES,
  createTaskInput,
  saveTaskAttachment,
} from './lib/intake.js'
import { PipelineRunError, createPipelineRunner } from './lib/pipeline-runner.js'

export const name = 'team-dashboard'
export const inject = ['tools', 'subagents', 'webServer', 'workspaceRegistry', 'workingDirectory', 'llm']

const SPAWN_PROVIDER = 'spawn'
const ROUTE_PREFIX = '/dsh-team-dashboard'
const ROUTE_WORKSPACES = `${ROUTE_PREFIX}/workspaces`
const ROUTE_TEAM = `${ROUTE_PREFIX}/team`
const ROUTE_MODELS = `${ROUTE_PREFIX}/models`
const ROUTE_SPECS = `${ROUTE_PREFIX}/specs`
const ROUTE_ROLE_MODELS = `${ROUTE_PREFIX}/role-models`
const ROUTE_COMMANDS = `${ROUTE_PREFIX}/commands`
const ROUTE_COMMAND_RUN = `${ROUTE_PREFIX}/commands/run`
const ROUTE_COMMAND_STOP = `${ROUTE_PREFIX}/commands/stop`
const ROUTE_PIPELINE = `${ROUTE_PREFIX}/pipeline`
const ROUTE_PIPELINE_FILE = `${ROUTE_PREFIX}/pipeline/file`
const ROUTE_PIPELINE_INTAKE = `${ROUTE_PREFIX}/pipeline/intake`
const ROUTE_PIPELINE_ATTACHMENTS = `${ROUTE_PREFIX}/pipeline/attachments`
const ROUTE_PIPELINE_RUN = `${ROUTE_PREFIX}/pipeline/run`
const ROUTE_PIPELINE_RUNS = `${ROUTE_PREFIX}/pipeline/runs`
const ROUTE_PIPELINE_RUNS_STOP = `${ROUTE_PREFIX}/pipeline/runs/stop`
const MAX_POST_BYTES = 64 * 1024
const FAILURE_MAP_LIMIT = 500

/** @param {number} status @param {string} message */
class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {unknown} body
 */
function sendJson(req, res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(payload),
  })
  res.end(req.method === 'HEAD' ? undefined : payload)
}

/**
 * @param {any} peer
 * @returns {boolean}
 */
function isOwner(peer) {
  return peer?.principal?.kind === 'owner'
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {any} peer
 * @param {'GET' | 'POST'} method
 * @returns {boolean}
 */
function allowOwnerMethod(req, res, peer, method) {
  if (!isOwner(peer)) {
    sendJson(req, res, 403, { error: 'owner access required' })
    return false
  }
  const methodAllowed = method === 'GET'
    ? (req.method === 'GET' || req.method === 'HEAD')
    : req.method === method
  if (!methodAllowed) {
    sendJson(req, res, 405, { error: 'method not allowed' })
    return false
  }
  return true
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {unknown} error
 */
function sendRouteError(req, res, error) {
  const status = error instanceof HttpError
    ? error.status
    : (error !== null && typeof error === 'object' && typeof error.status === 'number'
      && error.status >= 400 && error.status <= 599
      ? error.status
      : 500)
  sendJson(req, res, status, { error: error instanceof Error ? error.message : String(error) })
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {number} maxBytes
 * @returns {Promise<string>}
 */
function readRequestBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let settled = false
    req.on('data', chunk => {
      if (settled) return
      size += chunk.length
      if (size > maxBytes) {
        settled = true
        reject(new HttpError(413, 'payload too large'))
        req.resume()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      resolve(Buffer.concat(chunks).toString('utf8'))
    })
    req.on('error', () => {
      if (settled) return
      settled = true
      reject(new HttpError(400, 'request body unreadable'))
    })
  })
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {number} [maxBytes]
 * @returns {Promise<any>}
 */
async function readJsonRequest(req, maxBytes = MAX_POST_BYTES) {
  const essence = String(req.headers['content-type'] ?? '').split(';', 1)[0].trim().toLowerCase()
  if (essence !== 'application/json') throw new HttpError(415, 'content-type must be application/json')
  const text = await readRequestBody(req, maxBytes)
  try {
    return JSON.parse(text)
  } catch {
    throw new HttpError(400, 'request body must be valid JSON')
  }
}

/**
 * @param {any} ctx
 * @param {string} workspaceId
 * @returns {any}
 */
function requireWorkspace(ctx, workspaceId) {
  if (workspaceId === '') throw new HttpError(400, 'workspaceId is required')
  const workspace = ctx.workspaceRegistry.get(workspaceId)
  if (workspace === undefined) throw new HttpError(404, 'workspace not found')
  return workspace
}

/**
 * @param {any} ctx
 * @param {any} agent
 * @returns {string}
 */
function projectDirectory(ctx, agent) {
  const directory = ctx.workingDirectory.get(agent.session)
  if (typeof directory === 'string' && directory !== '') return directory
  const fromHeader = agent.session?.header?.cwd
  if (typeof fromHeader === 'string' && fromHeader !== '') return fromHeader
  throw new Error('Cannot determine the project directory for this session.')
}

/**
 * @param {string} directory
 */
async function loadProjectConfig(directory) {
  const loaded = await loadTeamConfig(directory)
  if (loaded.state === 'missing') {
    throw new Error(
      `No team config at ${loaded.filePath}. Create ${TEAM_CONFIG_RELATIVE_PATH} in the project root to define roles.`,
    )
  }
  if (loaded.state !== 'ok') {
    throw new Error(`Invalid team config at ${loaded.filePath}: ${loaded.errors.join('; ')}`)
  }
  return loaded
}

/**
 * @param {string} directory
 */
async function loadPipelineRoots(directory) {
  const loaded = await loadTeamConfig(directory)
  if (loaded.state === 'ok') {
    return {
      roots: [...loaded.config.specs.roots],
      configState: loaded.state,
      configErrors: [],
    }
  }
  return {
    roots: [...DEFAULT_SPEC_ROOTS],
    configState: loaded.state,
    configErrors: loaded.state === 'invalid' ? loaded.errors : [],
  }
}

/**
 * @param {any} ctx
 * @param {any} role
 */
function modelPolicyFor(ctx, role) {
  const settings = ctx.get('subagentModelSelection')
  if (settings === undefined) return { allowedRoutes: undefined, defaultRoute: undefined }
  return {
    allowedRoutes: Array.isArray(role.models) && role.models.length > 0 ? settings.allowedRoutes() : undefined,
    defaultRoute: settings.defaultRoute(),
  }
}

/**
 * @param {any} agent
 */
function parentModelSelection(agent) {
  return typeof agent.model?.current === 'function' ? agent.model.current() : undefined
}

/**
 * @param {'not-allowed' | 'model-selection-disabled'} reason
 * @returns {string}
 */
function skippedReasonText(reason) {
  return reason === 'not-allowed'
    ? 'not allowed for subagents'
    : 'requires the parent model route (subagent model selection is disabled)'
}

/**
 * @param {string} roleName
 * @param {{ skipped: any[] }} plan
 * @param {any} policy
 * @returns {string}
 */
function planError(roleName, plan, policy) {
  const skipped = plan.skipped
    .map(item => `${formatModelRoute(item.model)} (${skippedReasonText(item.reason)})`)
    .join('; ')
  const allowed = policy.allowedRoutes === undefined
    ? 'only the parent model route is currently allowed'
    : `allowed routes: ${policy.allowedRoutes.length === 0 ? 'none' : policy.allowedRoutes.map(formatModelRoute).join(', ')}`
  return `No allowed model route for role "${roleName}".`
    + (skipped === '' ? '' : ` Skipped: ${skipped}.`)
    + ` ${allowed}. Enable routes in Plugins → Subagent → Model selection.`
}

/**
 * @param {any} ctx
 * @param {any} parent
 * @param {string} requestedRole
 */
async function resolveRoleRequest(ctx, parent, requestedRole) {
  const directory = projectDirectory(ctx, parent)
  const loaded = await loadProjectConfig(directory)
  const config = loaded.config
  const roleName = requestedRole === '' ? config.defaultRole : requestedRole
  if (roleName === null || roleName === undefined) {
    const available = Object.keys(config.roles).join(', ')
    throw new Error(`No role was requested and no defaultRole is configured. Available roles: ${available}`)
  }
  if (!Object.hasOwn(config.roles, roleName)) {
    const available = Object.keys(config.roles).join(', ')
    throw new Error(`Unknown team role "${roleName}". Available roles: ${available}`)
  }
  const role = config.roles[roleName]
  const policy = modelPolicyFor(ctx, role)
  const parentSelection = parentModelSelection(parent)
  const plan = planRoleRoutes(role, { ...policy, parentSelection })
  if (plan.candidates.length === 0) throw new Error(planError(roleName, plan, policy))
  return { directory, loaded, config, roleName, role, policy, parentSelection, plan }
}

/**
 * @param {{ agentOptions?: { provider: string, model: string, reasoningEffort?: string }, source: string }} candidate
 * @param {{ provider?: string, model?: string } | undefined} parentSelection
 * @returns {string}
 */
function routeLabel(candidate, parentSelection) {
  if (candidate.agentOptions !== undefined) return formatModelRoute(candidate.agentOptions)
  if (candidate.source === 'parent' && parentSelection !== undefined
    && typeof parentSelection.provider === 'string' && typeof parentSelection.model === 'string') {
    return `parent ${parentSelection.provider}/${parentSelection.model}`
  }
  return candidate.source === 'default' ? 'default subagent route' : 'parent model'
}

/**
 * @param {any} ctx
 * @param {any} parent
 * @param {string} roleName
 * @param {any} role
 * @param {string} instruction
 * @param {string} task
 * @param {any} candidate
 * @param {'parent' | 'caller'} delivery
 * @param {string} label
 * @param {string | undefined} name
 * @param {AbortSignal} signal
 */
async function startRoleChild(ctx, parent, roleName, role, instruction, task, candidate, delivery, label, name, signal) {
  if (ctx.subagents.getProvider(SPAWN_PROVIDER) === undefined) {
    throw new Error(`The in-process "${SPAWN_PROVIDER}" subagent provider is not available in this profile.`)
  }
  const maxDepth = ctx.subagents.resolveMaxDepth()
  return await ctx.subagents.startActivation({
    provider: SPAWN_PROVIDER,
    label,
    ...(name === undefined ? {} : { name }),
    prompt: [{ type: 'text', text: buildRolePrompt(roleName, instruction, task) }],
    parent,
    ...(candidate.agentOptions === undefined ? {} : { agentOptions: candidate.agentOptions }),
    ...(maxDepth === undefined ? {} : { maxDepth }),
    signal,
    delivery,
  })
}

/**
 * @param {any[]} blocks
 * @returns {string}
 */
function extractText(blocks) {
  if (!Array.isArray(blocks)) return ''
  return blocks
    .filter(block => block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string')
    .map(block => block.text)
    .join('\n')
    .trim()
}

/**
 * @param {string} value
 * @param {number} limit
 * @returns {string}
 */
function truncate(value, limit) {
  return value.length <= limit ? value : `${value.slice(0, limit - 1)}…`
}

/**
 * @param {unknown} value
 * @param {number} limit
 * @returns {{ text: string, truncated: boolean }}
 */
function tailText(value, limit) {
  if (typeof value !== 'string') return { text: '', truncated: false }
  if (value.length <= limit) return { text: value, truncated: false }
  return { text: value.slice(value.length - limit), truncated: true }
}

/**
 * @param {any} result
 * @returns {string}
 */
function formatCommandRun(result) {
  const exit = result.exitCode === null || result.exitCode === undefined
    ? 'no exit code'
    : `exit code ${result.exitCode}`
  const lines = [
    `Command ${result.id ?? result.target} (${result.kind}) ${result.status}: ${exit}, `
    + `${result.durationMs} ms of ${result.timeoutMs} ms.`,
    `$ ${result.command}`,
  ]
  if (result.sandbox !== null && result.sandbox !== undefined) {
    const sandbox = result.sandbox
    const parts = [`sandbox ${sandbox.mode ?? 'unknown'}`]
    if (sandbox.enforcement !== undefined) parts.push(`enforcement ${sandbox.enforcement}`)
    if (sandbox.denied === true) parts.push('denied')
    if (sandbox.runnerFailed === true) parts.push('runner failed')
    lines.push(parts.join(', ') + '.')
  }
  const stdout = tailText(result.stdout?.text, 6000)
  const stderr = tailText(result.stderr?.text, 6000)
  if (stdout.text !== '') lines.push('', 'stdout:', stdout.text)
  if (stdout.truncated || result.stdout?.truncated === true) {
    lines.push(`[stdout truncated${result.stdout?.spillPath === undefined ? '' : `; full output: ${result.stdout.spillPath}`}]`)
  }
  if (stderr.text !== '') lines.push('', 'stderr:', stderr.text)
  if (stderr.truncated || result.stderr?.truncated === true) {
    lines.push(`[stderr truncated${result.stderr?.spillPath === undefined ? '' : `; full output: ${result.stderr.spillPath}`}]`)
  }
  if (stdout.text === '' && stderr.text === '') lines.push('', '(no output)')
  return lines.join('\n')
}

/**
 * @param {any} ctx
 * @param {Map<string, any>} failures
 * @param {ReturnType<typeof createCommandCenter>} commandCenter
 */
function registerTools(ctx, failures, commandCenter) {
  const rolesTool = {
    name: 'team_roles',
    description:
      'List the roles configured for this project in .dsh/team.yml: each role\'s description, ordered model chain '
      + '(primary then fallbacks), prompt file, and the project default role. Use it before team_spawn or team_run. '
      + 'Reads only; changes nothing.',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    isConcurrencySafe: () => true,
    async execute(_args, exec) {
      const agent = exec.agent
      if (agent === undefined) throw new Error('team_roles requires a calling agent')
      const directory = projectDirectory(ctx, agent)
      const loaded = await loadProjectConfig(directory)
      const settings = ctx.get('subagentModelSelection')
      return formatRoleList(loaded.config, settings?.defaultRoute(), loaded.filePath)
    },
  }

  const spawnTool = {
    name: 'team_spawn',
    description:
      'Delegate a task to a subagent acting as a project team role from .dsh/team.yml. The role\'s instructions '
      + 'are prepended to the task and the first allowed model in the role\'s chain is applied. Returns the child\'s '
      + 'name immediately; its final answer arrives as a completion notice. Use team_roles to see roles and team_run '
      + 'when automatic fallback across the model chain is needed.',
    parameters: {
      type: 'object',
      properties: {
        task: {
          type: 'string',
          description: 'The complete task for the role subagent.',
        },
        role: {
          type: 'string',
          description: 'Role name from .dsh/team.yml. Omit to use the project defaultRole when one is configured.',
        },
        name: {
          type: 'string',
          description: 'Optional short name for the child, unique among your children: lower-case letters, digits, and hyphens, starting with a letter; lead is reserved.',
        },
        description: {
          type: 'string',
          description: 'Optional short label for the child in the subagent list.',
        },
      },
      required: ['task'],
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          kind: { type: 'string', const: 'activation' },
          name: { type: 'string' },
          role: { type: 'string' },
          model: { type: 'string' },
        },
        required: ['kind', 'name', 'role'],
      },
      render: (_args, value) => [{
        type: 'text',
        text: `started subagent ${value.name} as role ${value.role}${value.model === undefined ? '' : ` using ${value.model}`}`,
      }],
      presentationMeta: (_args, value) => ({ kind: value.kind, name: value.name }),
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const parent = exec.agent
      if (parent === undefined) throw new Error('team_spawn requires a calling agent')
      const input = args !== null && typeof args === 'object' ? args : {}
      const task = typeof input.task === 'string' ? input.task.trim() : ''
      if (task === '') throw new Error('task must not be empty')
      const requestedRole = typeof input.role === 'string' ? input.role.trim() : ''
      const resolved = await resolveRoleRequest(ctx, parent, requestedRole)
      const candidate = resolved.plan.candidates[0]
      const instruction = await readRolePrompt(resolved.directory, resolved.role.prompt)
      const childName = typeof input.name === 'string' ? input.name.trim() : ''
      const childDescription = typeof input.description === 'string' ? input.description.trim() : ''
      const label = childDescription !== '' ? childDescription : resolved.roleName
      const started = await startRoleChild(
        ctx, parent, resolved.roleName, resolved.role, instruction, task, candidate,
        'parent', label, childName === '' ? undefined : childName, exec.signal,
      )
      return {
        kind: 'activation',
        name: started.name,
        role: resolved.roleName,
        model: routeLabel(candidate, resolved.parentSelection),
      }
    },
  }

  const runTool = {
    name: 'team_run',
    description:
      'Run a project team role to completion and return its final answer. The role\'s instructions are prepended '
      + 'to the task; the configured model chain is tried in order, moving to the next allowed route when a provider '
      + 'fails with rate-limit, quota, credential, server, timeout, transport or model-availability errors. Reports '
      + 'the attempts. Use team_spawn for fire-and-forget delegation with the first allowed model.',
    parameters: {
      type: 'object',
      properties: {
        task: {
          type: 'string',
          description: 'The complete task for the role subagent.',
        },
        role: {
          type: 'string',
          description: 'Role name from .dsh/team.yml. Omit to use the project defaultRole when one is configured.',
        },
        description: {
          type: 'string',
          description: 'Optional short label for the child in the subagent list.',
        },
      },
      required: ['task'],
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const parent = exec.agent
      if (parent === undefined) throw new Error('team_run requires a calling agent')
      const input = args !== null && typeof args === 'object' ? args : {}
      const task = typeof input.task === 'string' ? input.task.trim() : ''
      if (task === '') throw new Error('task must not be empty')
      const requestedRole = typeof input.role === 'string' ? input.role.trim() : ''
      const resolved = await resolveRoleRequest(ctx, parent, requestedRole)
      const instruction = await readRolePrompt(resolved.directory, resolved.role.prompt)
      const label = typeof input.description === 'string' && input.description.trim() !== ''
        ? input.description.trim()
        : resolved.roleName
      const run = await runRoleAttempts({
        candidates: resolved.plan.candidates,
        signal: exec.signal,
        async startAttempt(candidate) {
          const started = await startRoleChild(
            ctx, parent, resolved.roleName, resolved.role, instruction, task, candidate,
            'caller', label, undefined, exec.signal,
          )
          const originalDispose = started.dispose.bind(started)
          return {
            childId: started.childId,
            result: started.result,
            dispose: async () => {
              failures.delete(started.childId)
              await originalDispose()
            },
          }
        },
        failureCodeOf: childId => failures.get(childId)?.code,
      })
      if (run.ok) {
        const output = extractText(run.result.output)
        const successAttempt = run.attempts.find(item => item.status === 'completed')
          ?? run.attempts[run.attempts.length - 1]
        const model = successAttempt?.model ?? routeLabel(run.candidate, resolved.parentSelection)
        const lines = [
          `Role ${resolved.roleName} completed using ${model}${run.attempts.length > 1 ? ` after ${run.attempts.length} attempts` : ''}.`,
        ]
        if (run.attempts.length > 1) {
          lines.push('', 'Attempts:')
          run.attempts.forEach((attempt, index) => {
            const code = attempt.code === undefined ? '' : ` (${attempt.code})`
            lines.push(`- ${index + 1}. ${attempt.model ?? attempt.source}: ${attempt.status}${code}`)
          })
        }
        lines.push('', output === '' ? (run.result.diagnostic ?? '(no output)') : output)
        return lines.join('\n')
      }
      const attempts = run.attempts
        .map((attempt, index) => {
          const code = attempt.code === undefined ? '' : ` (${attempt.code})`
          return `${index + 1}. ${attempt.model ?? attempt.source}: ${attempt.status}${code}`
        })
        .join('; ')
      const detail = run.failure?.message === undefined ? '' : `: ${truncate(run.failure.message, 500)}`
      throw new Error(
        `Team role "${resolved.roleName}" failed after ${run.attempts.length} model attempt(s)${detail}.`
        + (attempts === '' ? '' : ` Attempts: ${attempts}.`),
      )
    },
  }

  const commandsTool = {
    name: 'team_commands',
    description:
      'List the project tests and checks configured in .dsh/team-commands.yml. Each entry has an id, optional label, '
      + 'group (test, check or infra), shell command and timeout. Use team_command to run one. Reads only.',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    isConcurrencySafe: () => true,
    async execute(_args, exec) {
      const agent = exec.agent
      if (agent === undefined) throw new Error('team_commands requires a calling agent')
      const directory = projectDirectory(ctx, agent)
      const listing = await commandCenter.list(directory)
      if (listing.commandsConfig.state === 'invalid') {
        throw new Error(`Invalid ${listing.commandsConfig.filePath}: ${listing.commandsConfig.errors.join('; ')}`)
      }
      if (listing.commands.length === 0) {
        return 'No project commands are configured in .dsh/team-commands.yml.'
      }
      const lines = [`Project commands from ${listing.commandsConfig.filePath}:`]
      for (const command of listing.commands) {
        const description = command.description === undefined ? '' : ` — ${command.description}`
        lines.push(
          `- ${command.id} [${command.group}] ${command.label}${description}: `
          + `${command.command} (timeout ${command.timeoutMs} ms)`,
        )
      }
      return lines.join('\n')
    },
  }

  const commandTool = {
    name: 'team_command',
    description:
      'Run one project command configured in .dsh/team-commands.yml and wait for it to finish. Returns pass/fail, '
      + 'exit status, duration and bounded stdout/stderr. Only one project command can run per workspace at a time. '
      + 'Use team_commands to discover ids. For arbitrary shell work use bash.',
    parameters: {
      type: 'object',
      properties: {
        id: {
          type: 'string',
          description: 'Command id from .dsh/team-commands.yml.',
        },
      },
      required: ['id'],
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    isConcurrencySafe: () => false,
    async execute(args, exec) {
      const agent = exec.agent
      if (agent === undefined) throw new Error('team_command requires a calling agent')
      const input = args !== null && typeof args === 'object' ? args : {}
      const id = typeof input.id === 'string' ? input.id.trim() : ''
      if (id === '') throw new Error('id must not be empty')
      const directory = projectDirectory(ctx, agent)
      const result = await commandCenter.runConfigured({ directory, id, signal: exec.signal })
      return formatCommandRun(result)
    },
  }

  ctx.effect(() => ctx.tools.register(rolesTool), 'team-dashboard: team_roles')
  ctx.effect(() => ctx.tools.register(spawnTool), 'team-dashboard: team_spawn')
  ctx.effect(() => ctx.tools.register(runTool), 'team-dashboard: team_run')
  ctx.effect(() => ctx.tools.register(commandsTool), 'team-dashboard: team_commands')
  ctx.effect(() => ctx.tools.register(commandTool), 'team-dashboard: team_command')
}

/**
 * @param {any} ctx
 * @param {Map<string, any>} failures
 */
function registerFailureObserver(ctx, failures) {
  ctx.on('agent/request-error', (payload, next) => {
    const agentId = payload?.agent?.id
    const failure = payload?.failure
    if (typeof agentId === 'string' && failure !== undefined) {
      failures.set(agentId, {
        code: typeof failure.code === 'string' ? failure.code : undefined,
        provider: typeof payload.provider === 'string' ? payload.provider : undefined,
        message: typeof failure.message === 'string' ? failure.message : undefined,
        at: Date.now(),
      })
      if (failures.size > FAILURE_MAP_LIMIT) {
        for (const key of failures.keys()) {
          if (failures.size <= 400) break
          failures.delete(key)
        }
      }
    }
    return next()
  })
}

/**
 * @param {any} ctx
 */
async function loadModelCatalog(ctx) {
  const llm = ctx.get('llm')
  if (llm === undefined) throw new HttpError(503, 'LLM service is unavailable')
  const providers = llm.listProviders()
  const errors = []
  const entries = await Promise.all(providers.map(async provider => {
    let models = []
    try {
      models = await llm.listModels(provider.id)
    } catch (error) {
      errors.push(`Cannot list models for ${provider.id}: ${error instanceof Error ? error.message : String(error)}`)
    }
    return {
      id: provider.id,
      name: provider.name,
      models: models.map(model => ({
        provider: model.provider ?? provider.id,
        id: model.id,
        name: model.name,
        ...(model.description === undefined ? {} : { description: model.description }),
      })),
    }
  }))
  const settings = ctx.get('subagentModelSelection')
  let allowedRoutes
  let defaultRoute
  let selectionError = null
  if (settings !== undefined) {
    try {
      allowedRoutes = settings.allowedRoutes()
    } catch (error) {
      selectionError = error instanceof Error ? error.message : String(error)
    }
    try {
      defaultRoute = settings.defaultRoute()
    } catch (error) {
      if (selectionError === null) selectionError = error instanceof Error ? error.message : String(error)
    }
  }
  const withAllowed = entries.map(provider => ({
    ...provider,
    models: provider.models.map(model => ({
      ...model,
      allowed: allowedRoutes === undefined
        ? null
        : allowedRoutes.some(route => route.provider === model.provider && route.model === model.id),
    })),
  }))
  return {
    providers: withAllowed,
    selection: {
      allowedRoutes: allowedRoutes ?? null,
      defaultRoute: defaultRoute ?? null,
      ...(selectionError === null ? {} : { error: selectionError }),
    },
    errors,
  }
}

/**
 * Extract the last committed assistant text from a standalone DSH session.
 * @param {any} session
 * @returns {Promise<string>}
 */
async function readLastAssistantText(session) {
  if (session === undefined || typeof session.readEvents !== 'function') return ''
  const endSeq = typeof session.seq === 'number' ? session.seq : 0
  if (endSeq <= 0) return ''
  const events = await session.readEvents(0, endSeq)
  if (!Array.isArray(events)) return ''
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index]
    if (event?.type !== 'assistant/message') continue
    const content = event.data?.content ?? event.data?.message?.content ?? event.content
    const text = extractText(content)
    if (text !== '') return text
  }
  return ''
}

/**
 * Resolve which project role should run for a Pipeline action.
 * @param {string} directory
 * @param {'research' | 'author' | 'role'} action
 * @param {string} requestedRole
 */
async function resolvePipelineRole(directory, action, requestedRole) {
  const loaded = await loadProjectConfig(directory)
  const roles = loaded.config.roles
  const available = Object.keys(roles)
  const defaultName = action === 'research' ? 'researcher' : (action === 'author' ? 'author' : '')
  const roleName = requestedRole !== '' ? requestedRole : defaultName
  if (roleName === '' || !Object.hasOwn(roles, roleName)) {
    throw new PipelineRunError(
      400,
      roleName === ''
        ? `Select a role. Available roles: ${available.join(', ')}`
        : `Role "${roleName}" is not configured in .dsh/team.yml. Available roles: ${available.join(', ')}`,
    )
  }
  return { config: loaded.config, roleName, role: roles[roleName] }
}

/**
 * Execute a standalone role run from the HTTP Pipeline route using the same
 * model-fallback chain (`runRoleAttempts`) as `team_run`.
 * @param {any} ctx
 * @param {Map<string, any>} failures
 * @param {{ directory: string, roleName: string, prompt: string, label: string, signal: AbortSignal }} params
 */
async function executePipelineRole(ctx, failures, params) {
  const agents = ctx.get('agents')
  if (agents === undefined || typeof agents.create !== 'function') {
    throw new PipelineRunError(503, 'Agent service is unavailable in this profile')
  }
  const loaded = await loadProjectConfig(params.directory)
  const role = loaded.config.roles[params.roleName]
  if (role === undefined) {
    throw new PipelineRunError(400, `Unknown team role "${params.roleName}"`)
  }
  const policy = modelPolicyFor(ctx, role)
  const plan = planRoleRoutes(role, { ...policy, parentSelection: undefined })
  if (plan.candidates.length === 0) {
    throw new PipelineRunError(409, planError(params.roleName, plan, policy))
  }
  const instruction = await readRolePrompt(params.directory, role.prompt)
  const fullPrompt = buildRolePrompt(params.roleName, instruction, params.prompt)
  const run = await runRoleAttempts({
    candidates: plan.candidates,
    signal: params.signal,
    async startAttempt(candidate) {
      const sessionId = crypto.randomUUID()
      const handle = await agents.create({
        sessionId,
        meta: { cwd: params.directory },
        ...(candidate.agentOptions === undefined ? {} : { agentOptions: candidate.agentOptions }),
        signal: params.signal,
      })
      const agentId = handle.agent?.id ?? sessionId
      const onAbort = () => {
        try {
          handle.agent?.cancel?.('caller')
        } catch {
          // Disposal still unwinds the agent below.
        }
      }
      if (params.signal.aborted) onAbort()
      else params.signal.addEventListener('abort', onAbort, { once: true })

      const result = (async () => {
        try {
          handle.agent.followup({
            content: [{ type: 'text', text: fullPrompt }],
            source: { kind: 'team-dashboard' },
          })
          await handle.agent.whenIdle()
          const recorded = failures.get(agentId)
          if (params.signal.aborted) {
            return { stopReason: 'aborted', output: [] }
          }
          const text = await readLastAssistantText(handle.agent.session)
          if (text === '' && recorded !== undefined) {
            return { stopReason: 'error', diagnostic: recorded.message ?? recorded.code ?? 'Model request failed', output: [] }
          }
          return { stopReason: 'completed', output: text === '' ? [] : [{ type: 'text', text }] }
        } catch (error) {
          return {
            stopReason: params.signal.aborted ? 'aborted' : 'error',
            diagnostic: error instanceof Error ? error.message : String(error),
            output: [],
          }
        } finally {
          params.signal.removeEventListener('abort', onAbort)
        }
      })()

      return {
        childId: agentId,
        result,
        dispose: async () => {
          params.signal.removeEventListener('abort', onAbort)
          failures.delete(agentId)
          await handle.dispose()
        },
      }
    },
    failureCodeOf: childId => failures.get(childId)?.code,
  })
  if (run.ok) {
    const successAttempt = run.attempts.find(item => item.status === 'completed')
      ?? run.attempts[run.attempts.length - 1]
    return {
      ok: true,
      output: extractText(run.result.output),
      model: successAttempt?.model ?? routeLabel(run.candidate, undefined),
      attempts: run.attempts,
    }
  }
  return {
    ok: false,
    output: '',
    attempts: run.attempts,
    error: run.failure?.message ?? `Role "${params.roleName}" failed`,
  }
}

/**
 * @param {any} ctx
 * @param {ReturnType<typeof createCommandCenter>} commandCenter
 * @param {ReturnType<typeof createPipelineRunner>} pipelineRunner
 */
function registerRoutes(ctx, commandCenter, pipelineRunner) {
  const workspacesHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'GET')) return
    try {
      const workspaces = ctx.workspaceRegistry.list().map(workspace => ({
        id: workspace.id,
        title: workspace.title,
        path: workspace.path,
      }))
      sendJson(req, res, 200, { workspaces })
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const teamHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'GET')) return
    try {
      const url = new URL(String(req.url), 'http://localhost')
      const workspace = requireWorkspace(ctx, url.searchParams.get('workspaceId') ?? '')
      const loaded = await loadTeamConfig(workspace.path)
      let details
      let selectionError = null
      if (loaded.state === 'ok') {
        const settings = ctx.get('subagentModelSelection')
        let defaultRoute
        let allowedRoutes
        try {
          defaultRoute = settings?.defaultRoute()
          if (settings !== undefined
            && Object.values(loaded.config.roles).some(role => Array.isArray(role.models) && role.models.length > 0)) {
            allowedRoutes = settings.allowedRoutes()
          }
        } catch (error) {
          selectionError = error instanceof Error ? error.message : String(error)
          allowedRoutes = undefined
        }
        details = await describeProjectRoles(workspace.path, loaded.config, { allowedRoutes, defaultRoute })
      }
      sendJson(req, res, 200, {
        workspace: { id: workspace.id, title: workspace.title, path: workspace.path },
        configPath: loaded.filePath,
        configFile: TEAM_CONFIG_RELATIVE_PATH,
        state: loaded.state,
        config: loaded.config,
        errors: loaded.errors,
        ...(details === undefined ? {} : { details }),
        ...(selectionError === null ? {} : { selectionError }),
      })
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const modelsHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'GET')) return
    try {
      sendJson(req, res, 200, await loadModelCatalog(ctx))
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const specsHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'GET')) return
    try {
      const url = new URL(String(req.url), 'http://localhost')
      const workspace = requireWorkspace(ctx, url.searchParams.get('workspaceId') ?? '')
      const loaded = await loadTeamConfig(workspace.path)
      if (loaded.state !== 'ok') {
        throw new HttpError(400, loaded.state === 'missing'
          ? `No team config at ${loaded.filePath}`
          : `Invalid team config at ${loaded.filePath}: ${loaded.errors.join('; ')}`)
      }
      const scan = await scanSpecs(workspace.path, loaded.config.specs.roots)
      sendJson(req, res, 200, {
        workspace: { id: workspace.id, title: workspace.title, path: workspace.path },
        roots: scan.roots,
        specs: scan.specs,
        errors: scan.errors,
      })
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const roleModelsHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'POST')) return
    try {
      const body = await readJsonRequest(req)
      if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'request body must be a JSON object')
      }
      const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : ''
      const roleName = typeof body.role === 'string' ? body.role.trim() : ''
      if (workspaceId === '') throw new HttpError(400, 'workspaceId is required')
      if (roleName === '') throw new HttpError(400, 'role is required')
      const workspace = requireWorkspace(ctx, workspaceId)
      const loaded = await loadTeamConfig(workspace.path)
      if (loaded.state !== 'ok') {
        throw new HttpError(loaded.state === 'missing' ? 404 : 400, loaded.state === 'missing'
          ? 'team config not found'
          : loaded.errors.join('; '))
      }
      if (!Object.hasOwn(loaded.config.roles, roleName)) {
        throw new HttpError(404, `Unknown team role "${roleName}"`)
      }
      let models
      try {
        models = normalizeRoleModels(body.models, `role "${roleName}"`)
      } catch (error) {
        throw new HttpError(400, error instanceof Error ? error.message : String(error))
      }
      const nextConfig = {
        ...loaded.config,
        version: 2,
        roles: {
          ...loaded.config.roles,
          [roleName]: { ...loaded.config.roles[roleName], models },
        },
      }
      await writeTeamConfig(workspace.path, nextConfig)
      sendJson(req, res, 200, { ok: true, workspaceId, role: roleName, models })
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const commandsHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'GET')) return
    try {
      const url = new URL(String(req.url), 'http://localhost')
      const workspace = requireWorkspace(ctx, url.searchParams.get('workspaceId') ?? '')
      const listing = await commandCenter.list(workspace.path)
      sendJson(req, res, 200, {
        workspace: { id: workspace.id, title: workspace.title, path: workspace.path },
        ...listing,
      })
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const commandRunHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'POST')) return
    try {
      const body = await readJsonRequest(req)
      if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'request body must be a JSON object')
      }
      const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : ''
      if (workspaceId === '') throw new HttpError(400, 'workspaceId is required')
      if (body.id !== undefined && typeof body.id !== 'string') throw new HttpError(400, '"id" must be a string')
      if (body.target !== undefined && typeof body.target !== 'string') {
        throw new HttpError(400, '"target" must be a string')
      }
      const id = typeof body.id === 'string' ? body.id.trim() : ''
      const target = typeof body.target === 'string' ? body.target.trim() : ''
      if ((id === '') === (target === '')) {
        throw new HttpError(400, 'provide exactly one of "id" or "target"')
      }
      const workspace = requireWorkspace(ctx, workspaceId)
      const result = id !== ''
        ? await commandCenter.runConfigured({ directory: workspace.path, id })
        : await commandCenter.runMakeTarget({ directory: workspace.path, target })
      sendJson(req, res, 200, result)
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const commandStopHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'POST')) return
    try {
      const body = await readJsonRequest(req)
      if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'request body must be a JSON object')
      }
      const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : ''
      if (workspaceId === '') throw new HttpError(400, 'workspaceId is required')
      const workspace = requireWorkspace(ctx, workspaceId)
      const stopped = await commandCenter.stop(workspace.path, { waitMs: 500 })
      sendJson(req, res, 200, { ok: true, stopped })
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const pipelineHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'GET')) return
    try {
      const url = new URL(String(req.url), 'http://localhost')
      const workspace = requireWorkspace(ctx, url.searchParams.get('workspaceId') ?? '')
      const rootsInfo = await loadPipelineRoots(workspace.path)
      const result = await discoverPipeline(workspace.path, rootsInfo.roots)
      sendJson(req, res, 200, {
        workspace: { id: workspace.id, title: workspace.title, path: workspace.path },
        roots: rootsInfo.roots,
        configState: rootsInfo.configState,
        configErrors: rootsInfo.configErrors,
        tasks: result.tasks,
        errors: result.errors,
      })
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const pipelineFileHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'GET')) return
    try {
      const url = new URL(String(req.url), 'http://localhost')
      const workspace = requireWorkspace(ctx, url.searchParams.get('workspaceId') ?? '')
      const relativePath = url.searchParams.get('path') ?? ''
      const rootsInfo = await loadPipelineRoots(workspace.path)
      const file = await readPipelineFile(workspace.path, rootsInfo.roots, relativePath)
      sendJson(req, res, 200, file)
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const pipelineIntakeHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'POST')) return
    try {
      const body = await readJsonRequest(req)
      if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'request body must be a JSON object')
      }
      const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : ''
      const workspace = requireWorkspace(ctx, workspaceId)
      const created = await createTaskInput(workspace.path, body)
      sendJson(req, res, 201, { ok: true, workspaceId, task: created })
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const pipelineAttachmentsHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'POST')) return
    try {
      const body = await readJsonRequest(req, MAX_ATTACHMENT_JSON_BYTES)
      if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'request body must be a JSON object')
      }
      const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : ''
      const workspace = requireWorkspace(ctx, workspaceId)
      const saved = await saveTaskAttachment(workspace.path, body)
      sendJson(req, res, 201, { ok: true, workspaceId, attachment: saved })
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const pipelineRunHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'POST')) return
    try {
      const body = await readJsonRequest(req)
      if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'request body must be a JSON object')
      }
      const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : ''
      const workspace = requireWorkspace(ctx, workspaceId)
      if (ctx.get('agents') === undefined) {
        throw new HttpError(503, 'Agent service is unavailable in this profile')
      }
      const started = await pipelineRunner.start({
        directory: workspace.path,
        ticket: body.ticket,
        action: body.action,
        role: body.role,
        note: body.note,
      })
      sendJson(req, res, 202, { workspaceId, ...started })
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const pipelineRunsHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'GET')) return
    try {
      const url = new URL(String(req.url), 'http://localhost')
      const workspace = requireWorkspace(ctx, url.searchParams.get('workspaceId') ?? '')
      const listing = await pipelineRunner.list(workspace.path)
      let availableRoles = []
      const loaded = await loadTeamConfig(workspace.path)
      if (loaded.state === 'ok') availableRoles = Object.keys(loaded.config.roles)
      sendJson(req, res, 200, {
        workspace: { id: workspace.id, title: workspace.title, path: workspace.path },
        agentServiceAvailable: ctx.get('agents') !== undefined,
        roles: availableRoles,
        ...listing,
      })
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  const pipelineRunsStopHandler = async (req, res, peer) => {
    if (!allowOwnerMethod(req, res, peer, 'POST')) return
    try {
      const body = await readJsonRequest(req)
      if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'request body must be a JSON object')
      }
      const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : ''
      const workspace = requireWorkspace(ctx, workspaceId)
      const result = await pipelineRunner.stop(workspace.path, body.runId)
      sendJson(req, res, 200, result)
    } catch (error) {
      sendRouteError(req, res, error)
    }
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_WORKSPACES,
    auth: 'required',
    handler: workspacesHandler,
  }), `team-dashboard: GET ${ROUTE_WORKSPACES}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_TEAM,
    auth: 'required',
    handler: teamHandler,
  }), `team-dashboard: GET ${ROUTE_TEAM}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_MODELS,
    auth: 'required',
    handler: modelsHandler,
  }), `team-dashboard: GET ${ROUTE_MODELS}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_SPECS,
    auth: 'required',
    handler: specsHandler,
  }), `team-dashboard: GET ${ROUTE_SPECS}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_ROLE_MODELS,
    auth: 'required',
    handler: roleModelsHandler,
  }), `team-dashboard: POST ${ROUTE_ROLE_MODELS}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_COMMANDS,
    auth: 'required',
    handler: commandsHandler,
  }), `team-dashboard: GET ${ROUTE_COMMANDS}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_COMMAND_RUN,
    auth: 'required',
    handler: commandRunHandler,
  }), `team-dashboard: POST ${ROUTE_COMMAND_RUN}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_COMMAND_STOP,
    auth: 'required',
    handler: commandStopHandler,
  }), `team-dashboard: POST ${ROUTE_COMMAND_STOP}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PIPELINE,
    auth: 'required',
    handler: pipelineHandler,
  }), `team-dashboard: GET ${ROUTE_PIPELINE}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PIPELINE_FILE,
    auth: 'required',
    handler: pipelineFileHandler,
  }), `team-dashboard: GET ${ROUTE_PIPELINE_FILE}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PIPELINE_INTAKE,
    auth: 'required',
    handler: pipelineIntakeHandler,
  }), `team-dashboard: POST ${ROUTE_PIPELINE_INTAKE}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PIPELINE_ATTACHMENTS,
    auth: 'required',
    handler: pipelineAttachmentsHandler,
  }), `team-dashboard: POST ${ROUTE_PIPELINE_ATTACHMENTS}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PIPELINE_RUN,
    auth: 'required',
    handler: pipelineRunHandler,
  }), `team-dashboard: POST ${ROUTE_PIPELINE_RUN}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PIPELINE_RUNS,
    auth: 'required',
    handler: pipelineRunsHandler,
  }), `team-dashboard: GET ${ROUTE_PIPELINE_RUNS}`)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PIPELINE_RUNS_STOP,
    auth: 'required',
    handler: pipelineRunsStopHandler,
  }), `team-dashboard: POST ${ROUTE_PIPELINE_RUNS_STOP}`)
}

/**
 * @param {any} ctx
 */
export function apply(ctx) {
  const failures = new Map()
  const commandCenter = createCommandCenter({ getShell: () => ctx.get('shell') })
  const pipelineRunner = createPipelineRunner({
    resolveRole: (directory, action, requestedRole) => resolvePipelineRole(directory, action, requestedRole),
    executeRole: params => executePipelineRole(ctx, failures, params),
  })
  registerFailureObserver(ctx, failures)
  registerTools(ctx, failures, commandCenter)
  registerRoutes(ctx, commandCenter, pipelineRunner)
  ctx.effect(() => () => {
    commandCenter.dispose()
    pipelineRunner.dispose()
  }, 'team-dashboard: cleanup')
}
