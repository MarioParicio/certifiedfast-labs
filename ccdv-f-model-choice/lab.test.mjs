import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  TICKETS, MODELS, POLICIES, attemptCostNano, share, simulate, evaluateAll,
  meanLatencyMs, percentileMs, costPerCorrect, usdPerThousand, formatUsd,
  perMonth, meetsSla, choose, minRecall,
} from './lab.mjs'

const base = evaluateAll()
const names = ['large', 'smallRetry', 'smallEscalate', 'medium']

function checkOutcome(outcome, expected) {
  const { costNano, attempts, correct, acceptedWrong, pending, groups } = outcome
  assert.deepEqual({ costNano, attempts, correct, acceptedWrong, pending, groups }, expected)
  assert.equal(outcome.tickets, TICKETS)
  assert.equal(correct + acceptedWrong + pending, TICKETS)
}

test('attempt costs include retry input and format exactly', () => {
  const costs = [attemptCostNano('haiku', 'first'), attemptCostNano('haiku', 'retry'), attemptCostNano('sonnet', 'first'), attemptCostNano('opus', 'first')]
  assert.deepEqual(costs, [250000, 280000, 5500000, 12000000])
  assert.deepEqual(costs.map(formatUsd), ['0.00025', '0.00028', '0.0055', '0.012'])
  assert.ok(costs[1] > costs[0])
})

test('share accepts only exact integer counts', () => {
  assert.equal(share(440, 396, 440), 396)
  assert.equal(share(220, 132, 440), 66)
  assert.throws(() => share(33, 1, 2), RangeError)
  assert.throws(() => share(1, 1, 0), RangeError)
  assert.equal(share(9000000000000000, 2, 2), 9000000000000000)
})

test('large base policy accounts for all outcomes', () => {
  checkOutcome(base.large, {
    costNano: 24000000000, attempts: [2000], correct: 1920, acceptedWrong: 0, pending: 80,
    groups: [{ ms: 3500, count: 2000 }],
  })
})

test('smallRetry fixes 132 of the 440 first failures', () => {
  checkOutcome(base.smallRetry, {
    costNano: 623200000, attempts: [2000, 440], correct: 1692, acceptedWrong: 0, pending: 308,
    groups: [{ ms: 1000, count: 1560 }, { ms: 2000, count: 440 }],
  })
  assert.equal(base.smallRetry.correct - MODELS.haiku.okFirst, 132)
})

test('smallEscalate sends 440 failures to Opus and fixes 396', () => {
  checkOutcome(base.smallEscalate, {
    costNano: 5780000000, attempts: [2000, 440], correct: 1956, acceptedWrong: 0, pending: 44,
    groups: [{ ms: 1000, count: 1560 }, { ms: 4500, count: 440 }],
  })
  assert.equal(base.smallEscalate.correct - MODELS.haiku.okFirst, 396)
})

test('medium base policy accounts for all outcomes', () => {
  checkOutcome(base.medium, {
    costNano: 11000000000, attempts: [2000], correct: 1840, acceptedWrong: 0, pending: 160,
    groups: [{ ms: 2000, count: 2000 }],
  })
})

test('cost formats, monthly bills and pending tickets are exact', () => {
  assert.deepEqual(names.map((name) => usdPerThousand(costPerCorrect(base[name]))), ['12.500', '0.368', '2.955', '5.978'])
  assert.deepEqual(names.map((name) => formatUsd(base[name].costNano)), ['24.00', '0.6232', '5.78', '11.00'])
  assert.deepEqual(names.map((name) => formatUsd(perMonth(base[name].costNano))), ['600.00', '15.58', '144.50', '275.00'])
  assert.deepEqual(names.map((name) => perMonth(base[name].pending)), [2000, 7700, 1100, 4000])
  assert.equal(usdPerThousand({ num: 1500, den: 1 }), '0.002')
})

test('mean and nearest-rank p95 describe different latency', () => {
  assert.deepEqual(names.map((name) => meanLatencyMs(base[name].groups)), [3500, 1220, 1770, 2000])
  assert.deepEqual(names.map((name) => percentileMs(base[name].groups, 95)), [3500, 2000, 4500, 2000])
  assert.equal(Math.ceil(95 * TICKETS / 100), 1900)
  assert.equal(base.smallEscalate.groups[0].count, 1560)
  assert.equal(percentileMs(base.smallEscalate.groups, 95), 4500)
})

test('choice filters both SLA requirements before comparing costs', () => {
  assert.deepEqual(names.map((name) => meetsSla(base[name])), [
    { correct: true, latency: true, ok: true },
    { correct: false, latency: true, ok: false },
    { correct: true, latency: true, ok: true },
    { correct: false, latency: true, ok: false },
  ])
  assert.equal(choose(base), 'smallEscalate')
  assert.equal(choose(base, { minCorrectPct: 95, p95MaxMs: 4000 }), 'large')
  assert.equal(choose(base, { minCorrectPct: 100, p95MaxMs: 5000 }), null)
  assert.equal(names.reduce((best, name) => BigInt(base[name].costNano) * BigInt(base[best].correct) < BigInt(base[best].costNano) * BigInt(base[name].correct) ? name : best), 'smallRetry')
  const tie = { ...base.large }
  assert.equal(choose({ zebra: tie, alpha: tie }), 'alpha')
  assert.equal(choose({ larger: { ...tie, costNano: 48000000000, correct: 3840 }, smaller: tie }), 'smaller')
})

test('half recall cuts the bill but delivers silent errors', () => {
  const half = evaluateAll(POLICIES, { recall: [1, 2] })
  const expected = [
    { costNano: 24000000000, attempts: [2000], correct: 1920, acceptedWrong: 40, pending: 40, groups: [{ ms: 3500, count: 2000 }] },
    { costNano: 561600000, attempts: [2000, 220], correct: 1626, acceptedWrong: 297, pending: 77, groups: [{ ms: 1000, count: 1780 }, { ms: 2000, count: 220 }] },
    { costNano: 3140000000, attempts: [2000, 220], correct: 1758, acceptedWrong: 231, pending: 11, groups: [{ ms: 1000, count: 1780 }, { ms: 4500, count: 220 }] },
    { costNano: 11000000000, attempts: [2000], correct: 1840, acceptedWrong: 80, pending: 80, groups: [{ ms: 2000, count: 2000 }] },
  ]
  names.forEach((name, index) => checkOutcome(half[name], expected[index]))
  assert.deepEqual(names.map((name) => formatUsd(half[name].costNano)), ['24.00', '0.5616', '3.14', '11.00'])
  assert.deepEqual(names.map((name) => meanLatencyMs(half[name].groups)), [3500, 1110, 1385, 2000])
  assert.deepEqual(names.map((name) => percentileMs(half[name].groups, 95)), [3500, 2000, 4500, 2000])
  assert.deepEqual(names.map((name) => usdPerThousand(costPerCorrect(half[name]))), ['12.500', '0.345', '1.786', '5.978'])
  assert.deepEqual(names.map((name) => formatUsd(perMonth(half[name].costNano))), ['600.00', '14.04', '78.50', '275.00'])
  assert.deepEqual(names.map((name) => perMonth(half[name].acceptedWrong)), [1000, 7425, 5775, 2000])
  assert.equal(choose(half), 'large')
  assert.ok(half.smallEscalate.costNano < base.smallEscalate.costNano)
  assert.ok(half.smallEscalate.correct < base.smallEscalate.correct)
  assert.ok(half.smallEscalate.acceptedWrong > base.smallEscalate.acceptedWrong)
})

test('minimum recall is an exact reduced theoretical fraction', () => {
  assert.deepEqual(minRecall(POLICIES.smallEscalate, 1900), [85, 99])
  assert.equal(minRecall(POLICIES.smallRetry, 1900), null)
  assert.equal(minRecall(POLICIES.large, 1900), null)
  assert.deepEqual(minRecall(POLICIES.smallRetry, 1560), [0, 1])
  assert.throws(() => simulate(POLICIES.smallEscalate, { recall: [86, 100] }), RangeError)
  assert.throws(() => simulate(POLICIES.smallEscalate, { recall: [85, 100] }), RangeError)
})

test('unmeasured transitions are rejected instead of guessed', () => {
  assert.throws(() => simulate([{ model: 'opus', kind: 'first' }, { model: 'sonnet', kind: 'first' }]), /not measured/)
})
