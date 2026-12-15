import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toMinutes, dedupe, planMerge } from './lab.mjs'

const makeTarget = () => [
  { sku: 'A100', stock: 25 },
  { sku: 'B200', stock: 9 },
  { sku: 'C300', stock: 10 },
]

const makeBatch = () => [
  { sku: 'A100', stock: 20, updatedAt: '10:00' },
  { sku: 'A100', stock: 18, updatedAt: '10:05' },
  { sku: 'B200', stock: 7, updatedAt: '09:30' },
  { sku: 'B200', stock: 7, updatedAt: '09:30' },
  { sku: 'C300', stock: 12, updatedAt: '11:00' },
  { sku: 'C300', stock: 15, updatedAt: '11:00' },
]

test('toMinutes reads a single-day HH:MM clock and rejects anything else', () => {
  assert.equal(toMinutes('00:00'), 0)
  assert.equal(toMinutes('09:30'), 570)
  assert.equal(toMinutes('23:59'), 1439)
  for (const bad of ['24:00', '9:30', '10:60', '10:05:00', '']) {
    assert.throws(() => toMinutes(bad), RangeError)
  }
})

test('guide case keeps newest A100, collapses B200 and quarantines C300', () => {
  const plan = planMerge(makeTarget(), makeBatch())
  assert.deepEqual(plan.upserts, [
    { sku: 'A100', stock: 18 },
    { sku: 'B200', stock: 7 },
  ])
  assert.deepEqual(plan.quarantine, [
    { sku: 'C300', stock: 12, updatedAt: '11:00' },
    { sku: 'C300', stock: 15, updatedAt: '11:00' },
  ])
  assert.deepEqual(plan.inventory, [
    { sku: 'A100', stock: 18 },
    { sku: 'B200', stock: 7 },
    { sku: 'C300', stock: 10 },
  ])
  assert.deepEqual(plan.stats, {
    batchRows: 6, distinctRows: 5, latestRows: 4, matched: 2, inserted: 0, unchanged: 1,
  })
})

test('exact duplicates collapse but a latest tie with different values is quarantined', () => {
  const batch = [
    { sku: 'B200', stock: 7, updatedAt: '09:30' },
    { sku: 'B200', stock: 8, updatedAt: '09:30' },
    { sku: 'B200', stock: 7, updatedAt: '09:30' },
    { sku: 'B200', stock: 99, updatedAt: '09:00' },
  ]
  assert.deepEqual(dedupe(batch), [
    { sku: 'B200', stock: 7, updatedAt: '09:30' },
    { sku: 'B200', stock: 8, updatedAt: '09:30' },
    { sku: 'B200', stock: 99, updatedAt: '09:00' },
  ])
  const plan = planMerge([{ sku: 'B200', stock: 9 }], batch)
  assert.deepEqual(plan.upserts, [])
  assert.deepEqual(plan.quarantine, [
    { sku: 'B200', stock: 7, updatedAt: '09:30' },
    { sku: 'B200', stock: 8, updatedAt: '09:30' },
  ])
  assert.deepEqual(plan.inventory, [{ sku: 'B200', stock: 9 }])
  assert.deepEqual(plan.stats, {
    batchRows: 4, distinctRows: 3, latestRows: 2, matched: 0, inserted: 0, unchanged: 1,
  })
})

test('new keys are inserted, untouched keys stay and new tied keys are not inserted', () => {
  const target = [
    { sku: 'A100', stock: 25 },
    { sku: 'E500', stock: 3 },
  ]
  const batch = [
    { sku: 'D400', stock: 5, updatedAt: '08:15' },
    { sku: 'A100', stock: 20, updatedAt: '10:00' },
    { sku: 'F600', stock: 1, updatedAt: '12:00' },
    { sku: 'F600', stock: 2, updatedAt: '12:00' },
  ]
  const plan = planMerge(target, batch)
  assert.deepEqual(plan.upserts, [
    { sku: 'A100', stock: 20 },
    { sku: 'D400', stock: 5 },
  ])
  assert.deepEqual(plan.quarantine, [
    { sku: 'F600', stock: 1, updatedAt: '12:00' },
    { sku: 'F600', stock: 2, updatedAt: '12:00' },
  ])
  assert.deepEqual(plan.inventory, [
    { sku: 'A100', stock: 20 },
    { sku: 'D400', stock: 5 },
    { sku: 'E500', stock: 3 },
  ])
  assert.deepEqual(plan.stats, {
    batchRows: 4, distinctRows: 4, latestRows: 4, matched: 1, inserted: 1, unchanged: 1,
  })
})

test('plan is identical for any input row order', () => {
  const baseline = planMerge(makeTarget(), makeBatch())
  const batch = makeBatch()
  const orders = [
    [...batch].reverse(),
    [3, 0, 5, 1, 4, 2].map((i) => batch[i]),
    [5, 4, 1, 2, 0, 3].map((i) => batch[i]),
  ]
  for (const rows of orders) {
    assert.deepEqual(planMerge([...makeTarget()].reverse(), rows), baseline)
  }
})

test('single-day clock treats 00:05 as older than 23:55', () => {
  const plan = planMerge([], [
    { sku: 'N100', stock: 1, updatedAt: '00:05' },
    { sku: 'N100', stock: 2, updatedAt: '23:55' },
  ])
  assert.deepEqual(plan.inventory, [{ sku: 'N100', stock: 2 }])
  assert.deepEqual(plan.stats, {
    batchRows: 2, distinctRows: 2, latestRows: 1, matched: 0, inserted: 1, unchanged: 0,
  })
})

test('a late batch with an older time still overwrites the target', () => {
  const first = planMerge(makeTarget(), makeBatch())
  const late = planMerge(first.inventory, [{ sku: 'A100', stock: 30, updatedAt: '09:00' }])
  assert.deepEqual(late.inventory, [
    { sku: 'A100', stock: 30 },
    { sku: 'B200', stock: 7 },
    { sku: 'C300', stock: 10 },
  ])
  assert.deepEqual(late.stats, {
    batchRows: 1, distinctRows: 1, latestRows: 1, matched: 1, inserted: 0, unchanged: 2,
  })
})

test('inputs stay untouched and invalid data fails loudly', () => {
  const target = makeTarget()
  const batch = makeBatch()
  planMerge(target, batch)
  assert.deepEqual(target, makeTarget())
  assert.deepEqual(batch, makeBatch())
  assert.throws(
    () => planMerge([{ sku: 'A100', stock: 1 }, { sku: 'A100', stock: 2 }], []),
    /Duplicate target key: A100/,
  )
  assert.throws(() => planMerge([], [{ sku: 'A100', stock: 1, updatedAt: '10:5' }]), RangeError)
})

test('a malformed input cannot become an inventory winner', () => {
  assert.throws(() => toMinutes(['10:00']), RangeError)
  assert.throws(() => planMerge([], [{sku: 'X', stock: NaN, updatedAt: '00:01'}]), RangeError)
  assert.throws(() => planMerge([{sku: '', stock: 5}], []), TypeError)
})
