import { fileURLToPath } from 'node:url'
import path from 'node:path'

export const PRICE = { inputPerMTok: 5, outputPerMTok: 25 }
export const MULTIPLIERS = { write5m: 1.25, write1h: 2, read: 0.1, batch: 0.5 }
export const PLANS = ['none', 'cache', 'batch', 'cache+batch']
export const CASE = {
  requests: 10000,
  groups: 1,
  prefixTokens: 50000,
  suffixTokens: 1500,
  outputTokens: 400,
  minCacheable: 4096,
  gapSeconds: 1,
  hitPercent: 96,
  maxWaitHours: 48,
  readMultiplier: 0.1,
}

function numberInRange(value, name, min, max = Infinity, integer = false) {
  if (typeof value !== 'number') throw new TypeError(`${name} must be a number`)
  if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new RangeError(`${name} is out of range`)
  }
}

function validate(scenario) {
  if (scenario === null || typeof scenario !== 'object' || Array.isArray(scenario)) throw new TypeError('scenario must be an object')
  numberInRange(scenario.requests, 'requests', 1, Infinity, true)
  numberInRange(scenario.groups, 'groups', 1, scenario.requests, true)
  for (const name of ['prefixTokens', 'suffixTokens', 'outputTokens']) numberInRange(scenario[name], name, 0, Infinity, true)
  numberInRange(scenario.minCacheable, 'minCacheable', 1, Infinity, true)
  numberInRange(scenario.gapSeconds, 'gapSeconds', 0)
  numberInRange(scenario.hitPercent, 'hitPercent', 0, 100, true)
  numberInRange(scenario.maxWaitHours, 'maxWaitHours', 0)
  const read = scenario.readMultiplier === undefined ? MULTIPLIERS.read : scenario.readMultiplier
  numberInRange(read, 'readMultiplier', 0, 1)
  if (read === 0) throw new RangeError('readMultiplier must be positive')
  return Math.round(read * 1000)
}

function checkTtl(ttl) {
  if (ttl !== '5m' && ttl !== '1h') throw new RangeError('unknown TTL')
}

function calculate(scenario, plan, options = {}) {
  const read = validate(scenario)
  if (!PLANS.includes(plan)) throw new RangeError('unknown plan')
  if (plan === 'cache+batch') checkTtl(options.batchTtl ?? '1h')
  const requests = BigInt(scenario.requests)
  const groups = BigInt(scenario.groups)
  const batch = plan === 'batch' || plan === 'cache+batch'
  const cached = (plan === 'cache' || plan === 'cache+batch') && scenario.prefixTokens >= scenario.minCacheable
  let ttl = null
  let hits = 0n
  let writes = 0n
  if (cached) {
    if (batch) {
      ttl = options.batchTtl ?? '1h'
      hits = (requests - groups) * BigInt(scenario.hitPercent) / 100n
    } else {
      ttl = scenario.gapSeconds > 300 && scenario.gapSeconds <= 3600 ? '1h' : '5m'
      if (scenario.gapSeconds <= 3600) hits = requests - groups
    }
    writes = requests - hits
  }
  const batchFactor = batch ? 500n : 1000n
  const prefixFactor = cached
    ? writes * BigInt(ttl === '5m' ? 1250 : 2000) + hits * BigInt(read)
    : requests * 1000n
  const prefix = BigInt(scenario.prefixTokens) * 5n * prefixFactor * batchFactor
  const suffix = requests * BigInt(scenario.suffixTokens) * 5n * 1000n * batchFactor
  const output = requests * BigInt(scenario.outputTokens) * 25n * 1000n * batchFactor
  return { plan, ttl, cached, writes: Number(writes), hits: Number(hits), prefix, suffix, output, total: prefix + suffix + output }
}

function publicCost(result) {
  return {
    plan: result.plan,
    ttl: result.ttl,
    cached: result.cached,
    writes: result.writes,
    hits: result.hits,
    prefixUsd: Number(result.prefix) / 1e12,
    suffixUsd: Number(result.suffix) / 1e12,
    outputUsd: Number(result.output) / 1e12,
    totalUsd: Number(result.total) / 1e12,
  }
}

export function tokenTotals(scenario) {
  validate(scenario)
  const requests = BigInt(scenario.requests)
  return {
    inputTokens: Number(requests * (BigInt(scenario.prefixTokens) + BigInt(scenario.suffixTokens))),
    outputTokens: Number(requests * BigInt(scenario.outputTokens)),
  }
}

export function planCost(scenario, plan, options = {}) {
  return publicCost(calculate(scenario, plan, options))
}

export function compare(scenario) {
  return PLANS.map((plan) => ({ ...planCost(scenario, plan), allowed: !plan.includes('batch') || scenario.maxWaitHours >= 24 }))
}

export function recommend(scenario) {
  const allowed = PLANS.filter((plan) => !plan.includes('batch') || scenario.maxWaitHours >= 24)
  let best = null
  for (const plan of allowed) {
    const current = calculate(scenario, plan)
    if (best === null || current.total < best.total) best = current
  }
  return { plan: best.plan, totalUsd: Number(best.total) / 1e12, allowed }
}

export function breakEvenHitPercent(scenario, versus = 'batch', ttl = '1h') {
  if (versus !== 'batch' && versus !== 'cache') throw new RangeError('unknown comparison plan')
  checkTtl(ttl)
  const target = calculate(scenario, versus).total
  for (let hitPercent = 0; hitPercent <= 100; hitPercent += 1) {
    if (calculate({ ...scenario, hitPercent }, 'cache+batch', { batchTtl: ttl }).total < target) return hitPercent
  }
  return null
}

export function breakEvenReads(ttl, readMultiplier = MULTIPLIERS.read) {
  checkTtl(ttl)
  numberInRange(readMultiplier, 'readMultiplier', 0, 1)
  if (readMultiplier === 0) throw new RangeError('readMultiplier must be positive')
  const read = Math.round(readMultiplier * 1000)
  if (read === 1000) return null
  const write = ttl === '5m' ? 1250 : 2000
  return Math.floor((write - 1000) / (1000 - read)) + 1
}

export function savingPercent(baseUsd, otherUsd) {
  return Math.round((1 - otherUsd / baseUsd) * 10000) / 100
}

export function formatUsd(number) {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(number)
}

export function report(scenario = CASE) {
  const lines = [
    `CCAR-P caching lab | example prices, not a real tariff: input ${PRICE.inputPerMTok} USD/MTok, output ${PRICE.outputPerMTok} USD/MTok`,
    `Case: ${scenario.requests.toLocaleString('en-US')} requests | prefix ${scenario.prefixTokens.toLocaleString('en-US')} tokens | variable part ${scenario.suffixTokens.toLocaleString('en-US')} | output ${scenario.outputTokens.toLocaleString('en-US')} | deadline ${scenario.maxWaitHours} h | batch hit rate ${scenario.hitPercent}%`,
    '',
    'plan          allowed   writes    hits   prefix USD   variable input USD   output USD   total USD',
  ]
  for (const result of compare(scenario)) {
    lines.push(`${result.plan.padEnd(14)}${(result.allowed ? 'yes' : 'no').padEnd(9)}${result.writes.toLocaleString('en-US').padStart(7)}${result.hits.toLocaleString('en-US').padStart(8)}${formatUsd(result.prefixUsd).padStart(13)}${formatUsd(result.suffixUsd).padStart(21)}${formatUsd(result.outputUsd).padStart(13)}${formatUsd(result.totalUsd).padStart(12)}`)
  }
  const best = recommend(scenario)
  lines.push('', `Recommended: ${best.plan} (${formatUsd(best.totalUsd)} USD)`)
  return lines.join('\n')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) console.log(report())
