import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CASE, DAY, OPTIONS, failover, primary, readableDuring, secondary, softDeleteCanRestore } from './lab.mjs'

const WINTER = 'winter-route.pdf'
const SPRING = 'spring-route.pdf'
const change = (changes) => ({ ...CASE, ...changes })

test('no option keeps a blob deleted two days ago', () => {
  assert.equal(primary(CASE).has(WINTER), false)
  for (const name of Object.keys(OPTIONS)) assert.notEqual(secondary(CASE, name)?.has(WINTER), true)
})

test('the secondary still has the blob only while the delete is in transit', () => {
  const fiveMinutes = change({ now: 98 * DAY + 5 })
  const tenMinutes = change({ now: 98 * DAY + 10 })
  assert.equal(secondary(fiveMinutes, 'RA-GZRS').has(WINTER), true)
  assert.equal(secondary(tenMinutes, 'RA-GZRS').has(WINTER), false)
})

test('failover does not bring the deleted map back and loses the latest write', () => {
  const result = failover(CASE, 'GZRS')
  assert.equal(result.live.has(WINTER), false)
  assert.deepEqual(result.lost, [SPRING])
  assert.deepEqual(failover(change({ lagMinutes: 0 }), 'GZRS').lost, [])
})

test('an overwritten version is reported as lost when it was not copied', () => {
  const events = [{ at: 0, type: 'write', blob: 'a', version: 1 }, { at: 95, type: 'write', blob: 'a', version: 2 }]
  const result = failover(change({ events, now: 100 }), 'GRS')
  assert.equal(result.live.get('a'), 1)
  assert.deepEqual(result.lost, ['a'])
})

test('zone outage needs zone redundancy or a readable secondary', () => {
  const expected = { 'LRS': 'nothing', 'ZRS': 'primary', 'GRS': 'nothing', 'RA-GRS': 'secondary', 'GZRS': 'primary', 'RA-GZRS': 'primary' }
  for (const [name, source] of Object.entries(expected)) assert.equal(readableDuring(CASE, name, 'zone'), source)
})

test('before failover only the RA options can be read in a region outage', () => {
  for (const name of Object.keys(OPTIONS)) {
    assert.equal(readableDuring(CASE, name, 'region'), name.startsWith('RA-') ? 'secondary' : 'nothing')
  }
})

test('soft delete restores inside the retention period and not after it', () => {
  assert.equal(softDeleteCanRestore(CASE, WINTER), true)
  assert.equal(softDeleteCanRestore(change({ now: 112 * DAY }), WINTER), true)
  assert.equal(softDeleteCanRestore(change({ now: 112 * DAY + 1 }), WINTER), false)
  assert.equal(softDeleteCanRestore(change({ softDeleteDays: 1 }), WINTER), false)
  assert.equal(softDeleteCanRestore(CASE, SPRING), false)
})

test('unknown options and outages are rejected', () => {
  assert.throws(() => secondary(CASE, 'XRS'), RangeError)
  assert.throws(() => readableDuring(CASE, 'LRS', 'planet'), RangeError)
})
