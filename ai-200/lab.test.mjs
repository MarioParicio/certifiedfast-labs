import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createState, balanceOf, businessKey, applyDelivery, attempt, replay } from './lab.mjs'

// Shared fixtures are frozen, so no test can leak state into another
const initial = createState({ 'C-88': 300 })
const award = Object.freeze({ deliveryId: 'd-1', orderId: 'P-5521', movementId: 'award-1', customerId: 'C-88', points: 120 })
const afterFirst = applyDelivery(initial, award).state

test('businessKey keeps parts apart where a joined string collides', () => {
  assert.equal(['P-1:award', '1'].join(':'), ['P-1', 'award:1'].join(':'))
  assert.notEqual(businessKey('P-1:award', '1'), businessKey('P-1', 'award:1'))
  assert.equal(businessKey('P-5521', 'award-1'), '["P-5521","award-1"]')
})

test('first delivery adds 120 points without touching the original state', () => {
  const result = attempt(initial, award)
  assert.equal(result.outcome, 'applied')
  assert.equal(result.settlement, 'complete')
  assert.equal(balanceOf(result.state, 'C-88'), 420)
  assert.equal(balanceOf(initial, 'C-88'), 300)
  assert.deepEqual(initial.processed, {})
  assert.throws(() => { initial.balances['C-88'] = 0 }, TypeError)
})

test('lost acknowledgement replay with a new delivery id is a duplicate', () => {
  const redelivery = { ...award, deliveryId: 'd-2' }
  const result = attempt(afterFirst, redelivery)
  assert.equal(result.outcome, 'duplicate')
  assert.equal(result.settlement, 'complete')
  assert.equal(result.state, afterFirst)
  assert.equal(balanceOf(result.state, 'C-88'), 420)
})

test('second movement on the same order is a legitimate award', () => {
  const second = { ...award, deliveryId: 'd-3', movementId: 'award-2', points: 30 }
  const result = attempt(afterFirst, second)
  assert.equal(result.outcome, 'applied')
  assert.equal(balanceOf(result.state, 'C-88'), 450)
  assert.equal(Object.keys(result.state.processed).length, 2)
})

test('same business key with a different payload is flagged as a conflict', () => {
  const tampered = { ...award, deliveryId: 'd-4', points: 150 }
  const result = attempt(afterFirst, tampered)
  assert.equal(result.outcome, 'conflict')
  assert.equal(result.settlement, 'deadLetter')
  assert.equal(result.state, afterFirst)
  assert.equal(balanceOf(result.state, 'C-88'), 420)
})

test('crash before commit discards work and the redelivery applies once', () => {
  const crashed = attempt(initial, award, { crashBeforeCommit: true })
  assert.equal(crashed.outcome, 'crashed')
  assert.equal(crashed.settlement, null)
  assert.equal(crashed.state, initial)
  assert.equal(balanceOf(crashed.state, 'C-88'), 300)
  const retried = attempt(crashed.state, { ...award, deliveryId: 'd-2' })
  assert.equal(retried.outcome, 'applied')
  assert.equal(balanceOf(retried.state, 'C-88'), 420)
})

test('full replay sequence ends at 450 with one conflict flagged', () => {
  const { state, log } = replay(initial, [
    { delivery: award, crashBeforeCommit: true },
    { delivery: { ...award, deliveryId: 'd-2' } },
    // d-2 was committed but its acknowledgement was lost, so the queue sends d-3
    { delivery: { ...award, deliveryId: 'd-3' } },
    { delivery: { ...award, deliveryId: 'd-4', movementId: 'award-2', points: 30 } },
    { delivery: { ...award, deliveryId: 'd-5', points: 150 } }
  ])
  assert.equal(balanceOf(state, 'C-88'), 450)
  assert.deepEqual(log.map((entry) => entry.outcome), ['crashed', 'applied', 'duplicate', 'applied', 'conflict'])
  assert.deepEqual(log.map((entry) => entry.settlement), [null, 'complete', 'complete', 'complete', 'deadLetter'])
  assert.equal(balanceOf(initial, 'C-88'), 300)
})

test('invalid deliveries are rejected before any transition', () => {
  assert.throws(() => applyDelivery(initial, { ...award, points: 0 }), RangeError)
  assert.throws(() => applyDelivery(initial, { ...award, deliveryId: '' }), TypeError)
  assert.throws(() => createState({ 'C-88': 1.5 }), TypeError)
})

test('an overflow cannot post a rounded balance or mark the movement as applied', () => {
  const full = createState({ 'C-88': Number.MAX_SAFE_INTEGER })
  assert.throws(() => applyDelivery(full, award), RangeError)
  assert.equal(balanceOf(full, 'C-88'), Number.MAX_SAFE_INTEGER)
  assert.deepEqual(full.processed, {})
})
