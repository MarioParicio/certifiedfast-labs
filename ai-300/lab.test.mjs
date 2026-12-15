import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluate, rows } from './lab.mjs'

test('rows hold exactly 1000 frozen examples with 80 positives', () => {
  assert.equal(rows.length, 1000)
  assert.equal(rows.filter((r) => r.label === 1).length, 80)
  assert.equal(rows.filter((r) => r.score === 0.6).length, 15)
  assert.equal(rows.filter((r) => r.score === 0.3).length, 17)
  assert.ok(rows.every((r) => r.score >= 0 && r.score <= 1 && (r.label === 0 || r.label === 1)))
  assert.ok(Object.isFrozen(rows) && Object.isFrozen(rows[0]))
})

test('cutoff 0.3 gives 72, 48, 8, 872 and cost 560', () => {
  assert.deepEqual(evaluate(rows, 0.3), {
    tp: 72, fp: 48, fn: 8, tn: 872,
    precision: 0.6, recall: 0.9, accuracy: 0.944, cost: 560,
  })
})

test('cutoff 0.6 gives 60, 15, 20, 905 and cost 875', () => {
  assert.deepEqual(evaluate(rows, 0.6), {
    tp: 60, fp: 15, fn: 20, tn: 905,
    precision: 0.8, recall: 0.75, accuracy: 0.965, cost: 875,
  })
})

test('default costs prefer 0.3 although accuracy and precision prefer 0.6', () => {
  const low = evaluate(rows, 0.3)
  const high = evaluate(rows, 0.6)
  assert.deepEqual([low.cost, high.cost], [560, 875])
  assert.deepEqual([low.accuracy, high.accuracy], [0.944, 0.965])
  assert.deepEqual([low.precision, high.precision], [0.6, 0.8])
})

test('a score equal to the cutoff counts as a positive prediction', () => {
  const atCut = evaluate(rows, 0.6)
  const justAbove = evaluate(rows, 0.61)
  assert.deepEqual([atCut.tp, atCut.fp], [60, 15])
  assert.deepEqual([justAbove.tp, justAbove.fp, justAbove.fn, justAbove.cost], [50, 10, 30, 1250])
  assert.equal(evaluate([{ score: 0.3, label: 0 }], 0.3).fp, 1)
})

test('raising the false positive cost from 14 to 15 reverses the ranking', () => {
  assert.deepEqual([evaluate(rows, 0.3, 14).cost, evaluate(rows, 0.6, 14).cost], [992, 1010])
  assert.deepEqual([evaluate(rows, 0.3, 15).cost, evaluate(rows, 0.6, 15).cost], [1040, 1025])
})

test('costs of 10 per false positive and 5 per false negative give 520 versus 250', () => {
  assert.equal(evaluate(rows, 0.3, 10, 5).cost, 520)
  assert.equal(evaluate(rows, 0.6, 10, 5).cost, 250)
})

test('a cutoff above every score flags nothing and leaves precision null', () => {
  assert.deepEqual(evaluate(rows, 0.95), {
    tp: 0, fp: 0, fn: 80, tn: 920,
    precision: null, recall: 0, accuracy: 0.92, cost: 3200,
  })
})

test('sets without actual positives leave recall null and empty sets cost 0', () => {
  const r = evaluate(rows.filter((row) => row.label === 0), 0.3)
  assert.deepEqual([r.tp, r.fp, r.fn, r.tn, r.precision, r.recall, r.cost], [0, 48, 0, 872, 0, null, 240])
  assert.deepEqual(evaluate([], 0.5), {
    tp: 0, fp: 0, fn: 0, tn: 0,
    precision: null, recall: null, accuracy: null, cost: 0,
  })
})

test('invalid thresholds, costs and rows are rejected', () => {
  assert.throws(() => evaluate(rows, Number.NaN), RangeError)
  assert.throws(() => evaluate(rows, 0.3, -1), RangeError)
  assert.throws(() => evaluate(rows, 0.3, 5, Infinity), RangeError)
  assert.throws(() => evaluate([{ score: 0.5, label: 2 }], 0.3), TypeError)
  assert.throws(() => evaluate([{ score: 1.5, label: 1 }], 0.3), TypeError)
})
