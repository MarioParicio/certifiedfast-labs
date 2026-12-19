import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PRICE, MULTIPLIERS, PLANS, CASE, tokenTotals, planCost, compare, recommend, breakEvenHitPercent, breakEvenReads, savingPercent, formatUsd, report } from './lab.mjs'

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`)
const scenario = (changes) => ({ ...CASE, ...changes })
const amounts = (input) => PLANS.map((plan) => planCost(input, plan).totalUsd)
const nearAll = (actual, expected) => actual.forEach((value, index) => near(value, expected[index]))

test('constants and token totals', () => {
  assert.deepEqual(PLANS, ['none', 'cache', 'batch', 'cache+batch'])
  assert.deepEqual(PRICE, { inputPerMTok: 5, outputPerMTok: 25 })
  assert.deepEqual(MULTIPLIERS, { write5m: 1.25, write1h: 2, read: 0.1, batch: 0.5 })
  assert.deepEqual(tokenTotals(CASE), { inputTokens: 515000000, outputTokens: 4000000 })
})

test('validation and immutable input', () => {
  for (const changes of [{ groups: 10001 }, { hitPercent: 101 }, { requests: 0 }, { prefixTokens: -1 }, { readMultiplier: 0 }, { gapSeconds: -1 }, { maxWaitHours: Infinity }, { minCacheable: 0 }, { suffixTokens: 1.5 }]) {
    assert.throws(() => planCost(scenario(changes), 'cache'), RangeError)
  }
  assert.throws(() => planCost(scenario({ groups: '1' }), 'cache'), TypeError)
  assert.throws(() => planCost(CASE, 'unknown'), RangeError)
  assert.throws(() => planCost(CASE, 'cache+batch', { batchTtl: 'wrong' }), RangeError)
  const input = structuredClone(CASE)
  const original = structuredClone(input)
  compare(input)
  recommend(input)
  breakEvenHitPercent(input)
  assert.deepEqual(input, original)
  const withoutRead = { ...CASE }
  delete withoutRead.readMultiplier
  near(planCost(withoutRead, 'cache').totalUsd, 425.2875)
})

test('unoptimized and batch cost breakdown', () => {
  for (const [plan, expected] of [['none', [2500, 75, 100, 2675]], ['batch', [1250, 37.5, 50, 1337.5]]]) {
    const result = planCost(CASE, plan)
    assert.deepEqual([result.ttl, result.cached, result.writes, result.hits], [null, false, 0, 0])
    nearAll([result.prefixUsd, result.suffixUsd, result.outputUsd, result.totalUsd], expected)
  }
})

test('sequential caching', () => {
  const result = planCost(CASE, 'cache')
  assert.deepEqual([result.ttl, result.cached, result.writes, result.hits], ['5m', true, 1, 9999])
  near(result.prefixUsd, 250.2875)
  near(result.totalUsd, 425.2875)
})

test('batch caching with either TTL', () => {
  const result = planCost(CASE, 'cache+batch')
  assert.deepEqual([result.ttl, result.cached, result.writes, result.hits], ['1h', true, 401, 9599])
  nearAll([result.prefixUsd, result.suffixUsd, result.outputUsd, result.totalUsd], [220.2375, 37.5, 50, 307.7375])
  const short = planCost(CASE, 'cache+batch', { batchTtl: '5m' })
  assert.deepEqual([short.ttl, short.writes, short.hits], ['5m', 401, 9599])
  near(short.totalUsd, 270.14375)
})

test('savings and recommendation', () => {
  nearAll([savingPercent(2675, 425.2875), savingPercent(2675, 1337.5), savingPercent(2675, 307.7375), savingPercent(425.2875, 307.7375)], [84.1, 50, 88.5, 27.64])
  assert.deepEqual(recommend(CASE), { plan: 'cache+batch', totalUsd: 307.7375, allowed: PLANS })
  assert.ok(compare(CASE).every((result) => result.allowed))
})

test('batch deadline and boundary', () => {
  const urgent = scenario({ maxWaitHours: 2 })
  assert.deepEqual(compare(urgent).map((result) => result.allowed), [true, true, false, false])
  assert.deepEqual(recommend(urgent), { plan: 'cache', totalUsd: 425.2875, allowed: ['none', 'cache'] })
  assert.equal(recommend(scenario({ maxWaitHours: 23 })).plan, 'cache')
  assert.equal(recommend(scenario({ maxWaitHours: 24 })).plan, 'cache+batch')
  near(recommend(scenario({ maxWaitHours: 24 })).totalUsd, 307.7375)
  near(planCost(urgent, 'batch').totalUsd, 1337.5)
  assert.equal(breakEvenHitPercent(urgent), 53)
})

test('no reuse and partial reuse', () => {
  const unique = scenario({ groups: 10000 })
  nearAll(amounts(unique), [2675, 3300, 1337.5, 2587.5])
  for (const plan of ['cache', 'cache+batch']) assert.deepEqual([planCost(unique, plan).writes, planCost(unique, plan).hits], [10000, 0])
  assert.equal(recommend(unique).plan, 'batch')
  near(savingPercent(2675, 3300), -23.36)
  for (const [groups, expected, writes, hits, best] of [[5000, [1862.5, 1337.5, 1447.5], 5200, 4800, 'batch'], [2500, [1143.75, 1337.5, 877.5], 2800, 7200, 'cache+batch']]) {
    const input = scenario({ groups })
    nearAll(amounts(input).slice(1), expected)
    const combined = planCost(input, 'cache+batch')
    assert.deepEqual([combined.writes, combined.hits], [writes, hits])
    assert.equal(recommend(input).plan, best)
  }
})

test('minimum cacheable size and ties', () => {
  for (const [prefixTokens, expected] of [[3000, [325, 325, 162.5, 162.5]], [4095, [379.75, 379.75, 189.875, 189.875]]]) {
    const input = scenario({ prefixTokens })
    nearAll(amounts(input), expected)
    for (const plan of ['cache', 'cache+batch']) assert.deepEqual([planCost(input, plan).cached, planCost(input, plan).ttl], [false, null])
    assert.equal(recommend(input).plan, 'batch')
  }
  assert.equal(recommend(scenario({ prefixTokens: 3000, maxWaitHours: 2 })).plan, 'none')
  const minimum = scenario({ prefixTokens: 4096 })
  nearAll(amounts(minimum), [379.8, 195.503552, 189.9, 105.541856])
  assert.deepEqual([planCost(minimum, 'cache').writes, planCost(minimum, 'cache').hits], [1, 9999])
  assert.deepEqual([planCost(minimum, 'cache+batch').writes, planCost(minimum, 'cache+batch').hits], [401, 9599])
})

test('batch hit sensitivity and strict thresholds', () => {
  for (const [hitPercent, writes, hits, total, best] of [[0, 10000, 0, 2587.5, 'cache'], [30, 7001, 2999, 1875.2375, 'cache'], [52, 4801, 5199, 1352.7375, 'cache'], [53, 4701, 5299, 1328.9875, 'cache'], [90, 1001, 8999, 450.2375, 'cache'], [91, 901, 9099, 426.4875, 'cache'], [92, 801, 9199, 402.7375, 'cache+batch'], [96, 401, 9599, 307.7375, 'cache+batch'], [100, 1, 9999, 212.7375, 'cache+batch']]) {
    const input = scenario({ hitPercent })
    const result = planCost(input, 'cache+batch')
    assert.deepEqual([result.writes, result.hits], [writes, hits])
    near(result.totalUsd, total)
    assert.equal(recommend(input).plan, best)
  }
  assert.equal(breakEvenHitPercent(CASE), 53)
  assert.equal(breakEvenHitPercent(CASE, 'cache'), 92)
  assert.equal(breakEvenHitPercent(CASE, 'batch', '5m'), 22)
  assert.equal(breakEvenHitPercent(scenario({ groups: 10000 })), null)
  assert.equal(breakEvenHitPercent(scenario({ prefixTokens: 3000 })), null)
})

test('sequential TTL cadence boundaries', () => {
  for (const [gapSeconds, ttl, writes, hits, prefix, total] of [[300, '5m', 1, 9999, 250.2875, 425.2875], [301, '1h', 1, 9999, 250.475, 425.475], [3600, '1h', 1, 9999, 250.475, 425.475], [3601, '5m', 10000, 0, 3125, 3300]]) {
    const result = planCost(scenario({ gapSeconds }), 'cache')
    assert.deepEqual([result.ttl, result.writes, result.hits], [ttl, writes, hits])
    nearAll([result.prefixUsd, result.totalUsd], [prefix, total])
  }
})

test('small groups, read break-even, alternate multiplier and report', () => {
  nearAll(amounts(scenario({ requests: 2, gapSeconds: 600 })), [0.535, 0.56, 0.2675, 0.5175])
  nearAll(amounts(scenario({ requests: 3, gapSeconds: 600 })).slice(0, 2), [0.8025, 0.6025])
  near(planCost(scenario({ requests: 2, gapSeconds: 1 }), 'cache').totalUsd, 0.3725)
  for (const [ttl, multiplier, reads] of [['5m', 0.1, 1], ['1h', 0.1, 2], ['5m', 0.05, 1], ['1h', 0.05, 2], ['5m', 0.9, 3], ['1h', 0.9, 11], ['5m', 1, null]]) assert.equal(breakEvenReads(ttl, multiplier), reads)
  const input = scenario({ readMultiplier: 0.05 })
  nearAll(amounts(input), [2675, 300.3, 1337.5, 247.74375])
  nearAll(PLANS.map((plan) => planCost(input, plan).prefixUsd), [2500, 125.3, 1250, 160.24375])
  assert.equal(recommend(input).plan, 'cache+batch')
  assert.equal(breakEvenHitPercent(input), 52)
  assert.equal(breakEvenHitPercent(input, 'cache'), 94)
  assert.equal(formatUsd(2675), '2,675.00')
  const output = report(CASE)
  for (const text of ['2,675.00', '425.29', '1,337.50', '307.74', 'Recommended: cache+batch (307.74 USD)']) assert.ok(output.includes(text))
})
