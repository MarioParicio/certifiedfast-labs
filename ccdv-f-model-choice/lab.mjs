export const NANO_PER_USD = 1_000_000_000
export const TICKETS = 2000
export const TICKETS_PER_MONTH = 50000
export const RETRY_EXTRA_INPUT = 300

export const MODELS = {
  haiku: { inNano: 100, outNano: 500, tokensIn: 1500, tokensOut: 200, okFirst: 1560, latencyMs: 1000 },
  sonnet: { inNano: 2000, outNano: 10000, tokensIn: 1500, tokensOut: 250, okFirst: 1840, latencyMs: 2000 },
  opus: { inNano: 4000, outNano: 20000, tokensIn: 1500, tokensOut: 300, okFirst: 1920, latencyMs: 3500 },
}

export const CONDITIONAL = {
  'haiku>haiku:retry': { ok: 132, of: 440 },
  'haiku>opus:first': { ok: 396, of: 440 },
}

export const POLICIES = {
  large: [{ model: 'opus', kind: 'first' }],
  smallRetry: [{ model: 'haiku', kind: 'first' }, { model: 'haiku', kind: 'retry' }],
  smallEscalate: [{ model: 'haiku', kind: 'first' }, { model: 'opus', kind: 'first' }],
  medium: [{ model: 'sonnet', kind: 'first' }],
}

export const SLA = { minCorrectPct: 95, p95MaxMs: 5000 }

function safeNumber(value) {
  const number = Number(value)
  if (!Number.isSafeInteger(number)) throw new RangeError('result is not a safe integer')
  return number
}

function conditionalRate(previous, current) {
  const key = `${previous.model}>${current.model}:${current.kind}`
  const rate = CONDITIONAL[key]
  if (!rate) throw new Error(`transition ${key} not measured`)
  return rate
}

export function attemptCostNano(model, kind) {
  const data = MODELS[model]
  if (!data || !['first', 'retry'].includes(kind)) throw new RangeError('unknown model or attempt kind')
  const input = data.tokensIn + (kind === 'retry' ? RETRY_EXTRA_INPUT : 0)
  return safeNumber(BigInt(input) * BigInt(data.inNano) + BigInt(data.tokensOut) * BigInt(data.outNano))
}

export function share(count, num, den) {
  const denominator = BigInt(den)
  const product = BigInt(count) * BigInt(num)
  if (denominator === 0n || product % denominator !== 0n) throw new RangeError('share must be a whole number with a nonzero denominator')
  return safeNumber(product / denominator)
}

export function simulate(steps, { recall = [1, 1], tickets = TICKETS } = {}) {
  let incoming = tickets
  let cost = 0n
  let correct = 0
  let acceptedWrong = 0
  let elapsed = 0
  const attempts = []
  const latencyGroups = new Map()

  for (let index = 0; index < steps.length; index++) {
    const current = steps[index]
    const rate = index === 0 ? null : conditionalRate(steps[index - 1], current)
    const ok = index === 0 ? MODELS[current.model].okFirst : share(incoming, rate.ok, rate.of)
    attempts.push(incoming)
    cost += BigInt(incoming) * BigInt(attemptCostNano(current.model, current.kind))
    const incorrect = incoming - ok
    const detected = share(incorrect, recall[0], recall[1])
    const silent = incorrect - detected
    correct += ok
    acceptedWrong += silent
    elapsed += MODELS[current.model].latencyMs
    const leaving = index === steps.length - 1 ? incoming : ok + silent
    if (leaving !== 0) latencyGroups.set(elapsed, (latencyGroups.get(elapsed) ?? 0) + leaving)
    incoming = detected
  }

  const groups = [...latencyGroups.entries()]
    .sort(([first], [second]) => first - second)
    .map(([ms, count]) => ({ ms, count }))
  return { steps, tickets, costNano: safeNumber(cost), correct, acceptedWrong, pending: incoming, attempts, groups }
}

export function evaluateAll(policies = POLICIES, options = {}) {
  return Object.fromEntries(Object.entries(policies).map(([name, steps]) => [name, simulate(steps, options)]))
}

export function meanLatencyMs(groups) {
  const total = groups.reduce((sum, group) => sum + BigInt(group.count), 0n)
  const weighted = groups.reduce((sum, group) => sum + BigInt(group.ms) * BigInt(group.count), 0n)
  if (total === 0n) throw new RangeError('no latency observations')
  return Number(weighted) / Number(total)
}

export function percentileMs(groups, pct) {
  const total = groups.reduce((sum, group) => sum + BigInt(group.count), 0n)
  if (total === 0n || !Number.isInteger(pct) || pct < 1 || pct > 100) throw new RangeError('invalid percentile or empty groups')
  const rank = (BigInt(pct) * total + 99n) / 100n
  let cumulative = 0n
  for (const group of [...groups].sort((first, second) => first.ms - second.ms)) {
    cumulative += BigInt(group.count)
    if (cumulative >= rank) return group.ms
  }
  throw new RangeError('invalid latency groups')
}

export function costPerCorrect(outcome) {
  return { num: outcome.costNano, den: outcome.correct }
}

export function usdPerThousand({ num, den }) {
  const divisor = BigInt(den) * 1000n
  if (divisor <= 0n || BigInt(num) < 0n) throw new RangeError('invalid cost fraction')
  const thousandths = (2n * BigInt(num) + divisor) / (2n * divisor)
  return `${thousandths / 1000n}.${(thousandths % 1000n).toString().padStart(3, '0')}`
}

export function formatUsd(nano) {
  const value = BigInt(nano)
  const negative = value < 0n
  const absolute = negative ? -value : value
  const whole = absolute / BigInt(NANO_PER_USD)
  const decimals = (absolute % BigInt(NANO_PER_USD)).toString().padStart(9, '0').replace(/0+$/, '').padEnd(2, '0')
  return `${negative ? '-' : ''}${whole}.${decimals}`
}

export function perMonth(value, tickets = TICKETS, volume = TICKETS_PER_MONTH) {
  return share(value, volume, tickets)
}

export function meetsSla(outcome, sla = SLA) {
  const correct = BigInt(outcome.correct) * 100n >= BigInt(sla.minCorrectPct) * BigInt(outcome.tickets)
  const latency = percentileMs(outcome.groups, 95) <= sla.p95MaxMs
  return { correct, latency, ok: correct && latency }
}

export function choose(outcomes, sla = SLA) {
  let best = null
  for (const [name, outcome] of Object.entries(outcomes)) {
    if (!meetsSla(outcome, sla).ok || outcome.correct <= 0) continue
    if (best === null) {
      best = [name, outcome]
      continue
    }
    const [bestName, bestOutcome] = best
    const left = BigInt(outcome.costNano) * BigInt(bestOutcome.correct)
    const right = BigInt(bestOutcome.costNano) * BigInt(outcome.correct)
    if (left < right || (left === right && (outcome.costNano < bestOutcome.costNano || (outcome.costNano === bestOutcome.costNano && name < bestName)))) best = [name, outcome]
  }
  return best === null ? null : best[0]
}

export function minRecall(steps, minCorrect) {
  if (steps.length !== 2) return null
  const first = MODELS[steps[0].model].okFirst
  const rate = conditionalRate(steps[0], steps[1])
  if (minCorrect <= first) return [0, 1]
  let numerator = BigInt(minCorrect - first) * BigInt(rate.of)
  let denominator = BigInt(TICKETS - first) * BigInt(rate.ok)
  if (denominator <= 0n || numerator > denominator) return null
  let firstValue = numerator
  let secondValue = denominator
  while (secondValue !== 0n) {
    const remainder = firstValue % secondValue
    firstValue = secondValue
    secondValue = remainder
  }
  numerator /= firstValue
  denominator /= firstValue
  return [safeNumber(numerator), safeNumber(denominator)]
}
