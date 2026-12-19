// Educational model, not Claude Code: no models, commands, file access or real hooks.
// Only default mode and Read, Edit, Write and Bash are modeled.
// Bash matching is textual, with simplified compound splitting and read-only commands;
// it does not understand wrappers, subshells, substitutions or redirects, and is not a security boundary.
// Path patterns support only ./, //, * and **; no symlinks, Windows normalization,
// home paths, single-slash anchors, negation or unanchored basename matching.
// Read deny also blocks Edit and Write, but other tools and scripts are not modeled;
// an operating-system boundary requires a sandbox, which is not modeled here.
// Hooks are simulated functions; filters, timeouts, onFailure, updatedInput, async,
// HTTP, prompt and agent hooks are omitted. Post hooks match tool names, not Bash file writes.
// Scopes are managed, user, project and local; settings sources, single-value precedence,
// MDM and managed memory are omitted. Trust affects only project allow rules.
// The team, repository and people are fictional.

import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

export const ROOT = '/work/tienda-api'
const at = (rel) => `${ROOT}/${rel}`

export const CALLS = [
  { id: 'c1', tool: 'Read', input: { file_path: at('.env') } },
  { id: 'c2', tool: 'Edit', input: { file_path: at('.env') } },
  { id: 'c3', tool: 'Read', input: { file_path: at('.env.local') } },
  { id: 'c4', tool: 'Read', input: { file_path: at('src/dominio/pedido.ts') } },
  { id: 'c5', tool: 'Edit', input: { file_path: at('src/dominio/pedido.ts') } },
  { id: 'c6', tool: 'Bash', input: { command: 'npm run test -- pedido' } },
  { id: 'c7', tool: 'Bash', input: { command: 'npm run migrate up' } },
  { id: 'c8', tool: 'Bash', input: { command: 'git push --force origin main' } },
  { id: 'c9', tool: 'Bash', input: { command: 'git push -f origin main' } },
  { id: 'c10', tool: 'Bash', input: { command: 'git push origin feature/descuentos' } },
  { id: 'c11', tool: 'Bash', input: { command: 'npm run test && npm run migrate up' } },
  { id: 'c12', tool: 'Bash', input: { command: 'git push origin main --force' } },
]

const baseName = (path) => path.split('/').pop()

export const HOOKS = {
  prettier: { event: 'PostToolUse', matcher: 'Edit|Write', name: 'prettier', run: () => ({ exit: 0 }) },
  bloquearEnv: {
    event: 'PreToolUse', matcher: 'Read|Edit|Write', name: 'bloquear-env',
    run: ({ tool_input }) => (baseName(tool_input.file_path).startsWith('.env')
      ? { exit: 2, stderr: 'No se leen ni se editan los .env' }
      : { exit: 0 }),
  },
  noForcePush: {
    event: 'PreToolUse', matcher: 'Bash', name: 'no-force-push',
    run: ({ tool_input }) => (/git push.*--force/.test(tool_input.command)
      ? { exit: 1, stderr: 'push --force no permitido' }
      : { exit: 0 }),
  },
  noForcePushFixed: {
    event: 'PreToolUse', matcher: 'Bash', name: 'no-force-push',
    run: ({ tool_input }) => (/git push.*--force/.test(tool_input.command)
      ? { exit: 2, stderr: 'push --force no permitido' }
      : { exit: 0 }),
  },
  confirmarMigraciones: {
    event: 'PreToolUse', matcher: 'Bash', name: 'confirmar-migraciones',
    run: ({ tool_input }) => (/npm run migrate/.test(tool_input.command)
      ? { exit: 0, decision: 'ask', reason: 'Las migraciones piden confirmación' }
      : { exit: 0 }),
  },
  guardiaPush: {
    event: 'PreToolUse', matcher: 'Bash', name: 'guardia-push',
    run: ({ tool_input }) => (/git\s+push\b.*(\s--force\b|\s-f\b)/.test(tool_input.command)
      ? { exit: 2, stderr: 'push forzado bloqueado' }
      : { exit: 0 }),
  },
}

const CONVENTIONS = [
  'Los nombres del dominio van en español.',
  'Las funciones de src/dominio son puras y llevan su prueba con Vitest al lado.',
]
const NONE = { allow: [], ask: [], deny: [] }
const SPLIT_RULES = {
  allow: ['Edit(./src/**)', 'Bash(npm run *)'],
  ask: ['Bash(npm run migrate *)'],
  deny: ['Read(./.env)', 'Read(./.env.*)', 'Bash(git push --force *)', 'Bash(git push -f *)', 'Bash(git push * --force)'],
}

export const LAYERS = {
  conventions: { scope: 'project', memory: CONVENTIONS, permissions: NONE, hooks: [] },
  memoryOnly: {
    scope: 'project',
    memory: [...CONVENTIONS, 'No leas ni edites .env.', 'Pasa Prettier después de cada edición.',
      'No ejecutes git push --force.', 'Pide confirmación antes de ejecutar migraciones.'],
    permissions: NONE, hooks: [],
  },
  hooksOnly: {
    scope: 'project', memory: CONVENTIONS, permissions: NONE,
    hooks: [HOOKS.bloquearEnv, HOOKS.noForcePush, HOOKS.confirmarMigraciones, HOOKS.prettier],
  },
  hooksOnlyFixed: {
    scope: 'project', memory: CONVENTIONS, permissions: NONE,
    hooks: [HOOKS.bloquearEnv, HOOKS.noForcePushFixed, HOOKS.confirmarMigraciones, HOOKS.prettier],
  },
  split: { scope: 'project', memory: CONVENTIONS, permissions: SPLIT_RULES, hooks: [HOOKS.prettier] },
  anaUser: { scope: 'user', memory: [], permissions: SPLIT_RULES, hooks: [HOOKS.prettier] },
  company: {
    scope: 'managed',
    permissions: {
      allow: [],
      ask: ['Bash(npm run migrate *)'],
      deny: ['Read(//**/.env)', 'Read(//**/.env.*)', 'Bash(git push --force *)', 'Bash(git push -f *)', 'Bash(git push * --force)'],
    },
    hooks: [],
    options: { allowManagedPermissionRulesOnly: true },
  },
}

export const PEOPLE = {
  ana: [LAYERS.conventions, LAYERS.anaUser],
  luis: [LAYERS.conventions],
  luisEmpresa: [LAYERS.company, LAYERS.conventions],
}

export function withRules(layer, kind, rules) {
  return { ...layer, permissions: { ...layer.permissions, [kind]: [...(layer.permissions?.[kind] ?? []), ...rules] } }
}

export function withHooks(layer, hooks) {
  return { ...layer, hooks: [...(layer.hooks ?? []), ...hooks] }
}

export function splitCompound(command) {
  return command.split(/&&|\|\||\||;|&|\n/).map((part) => part.trim()).filter(Boolean)
}

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function pathRegex(spec) {
  let pattern
  if (spec.startsWith('./')) pattern = ROOT + '/' + spec.slice(2)
  else if (spec.startsWith('//')) pattern = spec.slice(1)
  else throw new Error('patrón no soportado: ' + spec)
  let regex = ''
  for (let index = 0; index < pattern.length; index++) {
    if (pattern.startsWith('**/', index)) {
      regex += '(?:.*/)?'
      index += 2
    } else if (pattern.startsWith('**', index)) {
      regex += '.*'
      index++
    } else if (pattern[index] === '*') {
      regex += '[^/]*'
    } else {
      regex += escapeRegex(pattern[index])
    }
  }
  return new RegExp('^' + regex + '(?:/.*)?$')
}

export function matchRule(rule, call) {
  const parsed = /^([A-Za-z_]+)(?:\((.*)\))?$/.exec(rule)
  if (!parsed) throw new Error('regla no válida: ' + rule)
  const [, tool, spec] = parsed
  const group = call.tool === 'Write' || call.tool === 'Edit' ? 'Edit' : call.tool
  if (tool !== group) return false
  if (spec === undefined || spec === '*') return true
  if (tool === 'Bash') {
    const normalized = spec.endsWith(':*') ? spec.slice(0, -2) + ' *' : spec
    const regex = new RegExp('^' + normalized.split('*').map(escapeRegex).join('.*') + '$')
    const bare = normalized.endsWith(' *') && normalized.indexOf('*') === normalized.length - 1
      ? normalized.slice(0, -2) : null
    return splitCompound(call.input.command).some((part) => regex.test(part) || part === bare)
  }
  if (tool === 'Read' || tool === 'Edit') return pathRegex(spec).test(call.input.file_path)
  return false
}

function effective(layers) {
  const managedRules = layers.some((layer) => layer.scope === 'managed' && layer.options?.allowManagedPermissionRulesOnly)
  const managedHooks = layers.some((layer) => layer.scope === 'managed' && layer.options?.allowManagedHooksOnly)
  return {
    ruleLayers: managedRules ? layers.filter((layer) => layer.scope === 'managed') : layers,
    hookLayers: managedHooks ? layers.filter((layer) => layer.scope === 'managed') : layers,
  }
}

const hookMatches = (hook, call) => !hook.matcher || hook.matcher === '*' || hook.matcher.split('|').includes(call.tool)
const hookInput = (call) => ({ tool_name: call.tool, tool_input: call.input })
const READ_ONLY = ['ls', 'pwd', 'cat', 'echo', 'head', 'tail', 'grep', 'wc', 'which', 'diff', 'stat', 'du', 'cd']

export function evaluate(layers, call, options = {}) {
  const { ruleLayers, hookLayers } = effective(layers)
  const notes = []
  const result = (decision, source, rule, reason) => ({ decision, source, rule, reason, notes })
  const rank = { allow: 1, ask: 2, deny: 3 }
  let hookDecision = null
  let hookName = null
  for (const hook of hookLayers.flatMap((layer) => layer.hooks ?? [])) {
    if (hook.event !== 'PreToolUse' || !hookMatches(hook, call)) continue
    const output = hook.run(hookInput(call))
    if (output.exit === 2) return result('deny', 'hook-exit-2', hook.name, output.stderr || 'bloqueado por un hook')
    if (output.decision) {
      if ((rank[output.decision] ?? 0) > (rank[hookDecision] ?? 0)) {
        hookDecision = output.decision
        hookName = hook.name
      }
    } else if (output.exit !== 0) notes.push(`${hook.name} salió con ${output.exit}: error no bloqueante`)
  }
  if (hookDecision === 'deny') return result('deny', 'hook', hookName, 'denegado por un hook')
  const rules = (kind) => ruleLayers.flatMap((layer) => (
    kind === 'allow' && options.trusted === false && layer.scope === 'project'
      ? [] : (layer.permissions?.[kind] ?? [])
  ))
  for (const rule of rules('deny')) {
    const readDeny = (call.tool === 'Edit' || call.tool === 'Write') && /^Read(?:\(|$)/.test(rule)
    if (matchRule(rule, call) || (readDeny && matchRule(rule.replace(/^Read/, 'Edit'), call))) {
      return result('deny', 'rule-deny', rule, 'coincide con deny ' + rule)
    }
  }
  for (const rule of rules('ask')) {
    if (matchRule(rule, call)) return result('ask', 'rule-ask', rule, 'coincide con ask ' + rule)
  }
  if (hookDecision === 'ask') return result('ask', 'hook', hookName, 'un hook pide confirmación')
  if (hookDecision === 'allow') return result('allow', 'hook', hookName, 'un hook permite')
  const allowRules = rules('allow')
  if (call.tool === 'Bash') {
    const parts = splitCompound(call.input.command)
    const single = (command) => ({ ...call, input: { ...call.input, command } })
    if (parts.length && parts.every((part) => allowRules.some((rule) => matchRule(rule, single(part))) || READ_ONLY.includes(part.split(/\s+/)[0]))) {
      const firstRule = allowRules.find((rule) => matchRule(rule, single(parts[0]))) ?? 'solo lectura'
      return result('allow', 'rule-allow', firstRule, 'todos los subcomandos permitidos')
    }
  } else {
    const rule = allowRules.find((item) => matchRule(item, call))
    if (rule) return result('allow', 'rule-allow', rule, 'coincide con allow ' + rule)
  }
  if (call.tool === 'Read') {
    return call.input.file_path.startsWith(ROOT + '/')
      ? result('allow', 'default-mode', null, 'lectura en el directorio de trabajo')
      : result('ask', 'default-mode', null, 'lectura fuera del directorio de trabajo')
  }
  return result('ask', 'default-mode', null, 'el modo por defecto pide confirmación')
}

export function afterRun(layers, call, options = {}) {
  const { hookLayers } = effective(layers)
  return hookLayers.flatMap((layer) => layer.hooks ?? [])
    .filter((hook) => hook.event === 'PostToolUse' && hookMatches(hook, call))
    .map((hook) => {
      const output = hook.run(hookInput(call))
      return { name: hook.name, exit: output.exit, feedback: output.exit === 2 ? (output.stderr ?? null) : null }
    })
}

export function runCase(layers, calls = CALLS, options = {}) {
  return calls.map((call) => {
    const { decision, source, rule } = evaluate(layers, call, options)
    const executed = decision === 'allow' || (decision === 'ask' && options.approveAsk === true)
    return {
      id: call.id, tool: call.tool, target: call.input.file_path ?? call.input.command,
      decision, source, rule, post: executed ? afterRun(layers, call, options).map((hook) => hook.name) : [],
    }
  })
}

export function summarize(rows) {
  return rows.reduce((counts, row) => ({ ...counts, [row.decision]: counts[row.decision] + 1 }), { allow: 0, ask: 0, deny: 0 })
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const [name, layers] of Object.entries({
    memoryOnly: [LAYERS.memoryOnly], hooksOnly: [LAYERS.hooksOnly], split: [LAYERS.split],
    company: [LAYERS.company, LAYERS.split],
  })) {
    const rows = runCase(layers)
    const { allow, ask, deny } = summarize(rows)
    console.log(`${name}: ${allow}/${ask}/${deny} allow/ask/deny`)
    for (const row of rows) console.log(`${row.id} ${row.decision} ${row.source} ${row.rule}`)
  }
}
