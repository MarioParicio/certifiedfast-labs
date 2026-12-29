import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OCCUPANCY, MEASURES, divide, evaluate, removeFilters, sum } from './lab.mjs'

const MONDAY = { date: '2026-11-09' }
const TUESDAY = { date: '2026-11-10' }
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`)
const row = (slicer, name) => evaluate(slicer).find((item) => item.name === name)

test('occupancy is 30% in both rooms on Monday', () => {
  assert.deepEqual(row(MONDAY, 'occupancy').values, [0.3, 0.3])
})

test('removing only the room keeps the selected day', () => {
  assert.deepEqual(row(MONDAY, 'share, room removed').values, [18 / 30, 12 / 30])
  assert.deepEqual(row(TUESDAY, 'share, room removed').values, [30 / 40, 10 / 40])
})

test('shares add up to 100% only when the denominator keeps the day', () => {
  for (const slicer of [MONDAY, TUESDAY]) near(row(slicer, 'share, room removed').rowSum, 1)
  near(row(MONDAY, 'share, all removed').rowSum, 30 / 70)
  near(row(TUESDAY, 'share, all removed').rowSum, 40 / 70)
})

test('with no date selected both share measures agree, so the bug is hidden', () => {
  assert.deepEqual(row({}, 'share, room removed').values, row({}, 'share, all removed').values)
  near(row({}, 'share, all removed').rowSum, 1)
})

test('the mixed denominator adds up to the overall occupancy', () => {
  assert.deepEqual(row(MONDAY, 'mixed denominator').values, [0.18, 0.12])
  near(row(MONDAY, 'mixed denominator').rowSum, 0.3)
})

test('two daily shares cannot be averaged to get the share of both days', () => {
  const daily = [MONDAY, TUESDAY].map((slicer) => row(slicer, 'share, room removed').values[0])
  near((daily[0] + daily[1]) / 2, 0.675)
  near(row({}, 'share, room removed').values[0], 48 / 70)
})

test('removeFilters does not change the original context', () => {
  const context = { room: 'A', ...MONDAY }
  assert.deepEqual(removeFilters(context, 'room'), MONDAY)
  assert.deepEqual(removeFilters(context), {})
  assert.deepEqual(context, { room: 'A', ...MONDAY })
})

test('a day with no rows returns blank', () => {
  const context = { room: 'A', date: '2026-11-11' }
  assert.equal(sum(OCCUPANCY, 'occupied', context), 0)
  assert.equal(divide(0, 0), null)
  for (const measure of ['occupancy', 'share, room removed']) assert.equal(MEASURES[measure](OCCUPANCY, context), null)
})
