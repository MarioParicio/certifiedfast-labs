import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isCalendarDay, dayNumber, checkShape, classify, processExtraction } from './lab.mjs'

const out = (start, end, extra = {}) => JSON.stringify({
  student: 'Nerea', start, end, status: end === null ? 'incomplete' : 'complete', ...extra,
})
const EVIDENCE = { start: '2026-03-05', end: '2026-03-12' }
const REVERSED = out('2026-03-12', '2026-03-05')
const FAITHFUL = out('2026-03-05', '2026-03-12')

test('calendar layer knows month lengths and leap years', () => {
  const inputs = ['2026-03-12', '2026-02-29', '2028-02-29', '2000-02-29', '1900-02-29', '2026-04-31', '2026-13-01', '2026-3-5']
  assert.deepEqual(inputs.map((text) => isCalendarDay(text)), [true, false, true, true, false, false, false, false])
})

test('dayNumber counts whole days without Date', () => {
  assert.equal(dayNumber('1970-01-01'), 0)
  assert.equal(dayNumber('2000-03-01'), 11017)
  assert.equal(dayNumber('2028-03-02') - dayNumber('2028-02-27'), 4)
  assert.equal(dayNumber('2026-03-02') - dayNumber('2026-02-27'), 3)
})

test('shape layer rejects broken JSON, extra fields and wrong formats', () => {
  assert.deepEqual(checkShape('{"student":"Nerea"'), { ok: false, errors: ['not-json'] })
  assert.deepEqual(checkShape('[]'), { ok: false, errors: ['not-object'] })
  assert.deepEqual(checkShape(out('2026-03-05', '2026-03-12', { confidence: 0.9 })), { ok: false, errors: ['extra:confidence'] })
  const noEnd = JSON.stringify({ student: 'Nerea', start: '2026-03-05', status: 'incomplete' })
  assert.deepEqual(checkShape(noEnd), { ok: false, errors: ['missing:end'] })
  assert.deepEqual(checkShape(out('5/3/2026', '2026-03-12')).errors, ['format:start'])
  const mismatch = JSON.stringify({ student: 'Nerea', start: '2026-03-05', end: null, status: 'complete' })
  assert.deepEqual(checkShape(mismatch).errors, ['status-mismatch'])
})

test('impossible days are a calendar error, not a chronology error', () => {
  assert.equal(checkShape(out('2026-02-29', '2026-03-12')).ok, true)
  assert.deepEqual(classify(out('2026-02-29', '2026-03-12')), { kind: 'calendar', errors: ['calendar:start'] })
  assert.deepEqual(classify(out('2026-03-05', '2026-02-30')), { kind: 'calendar', errors: ['calendar:end'] })
  assert.equal(classify(out('2028-02-29', '2028-03-07')).days, 7)
  assert.equal(classify(REVERSED).days, -7)
})

test('same-day period is accepted with zero days', () => {
  assert.deepEqual(processExtraction([out('2026-03-12', '2026-03-12')], null), {
    state: 'accepted',
    reason: 'valid',
    trace: ['first:ok->accepted'],
    feedback: null,
    record: { student: 'Nerea', start: '2026-03-12', end: '2026-03-12', status: 'complete' },
    days: 0,
    pending: null,
    errors: [],
  })
})

test('extra field without evidence goes to review', () => {
  const result = processExtraction([out('2026-03-05', '2026-03-12', { confidence: 0.9 })], null)
  assert.equal(result.state, 'review')
  assert.equal(result.reason, 'no-evidence')
  assert.deepEqual(result.errors, ['extra:confidence'])
  assert.deepEqual(result.trace, ['first:shape->review'])
  assert.equal(result.pending, null)
})

test('absent end stays null and asks for explicit review', () => {
  const result = processExtraction([out('2026-03-05', null)], { start: '2026-03-05', end: null })
  assert.equal(result.state, 'review')
  assert.equal(result.reason, 'end-unavailable')
  assert.equal(result.days, null)
  assert.equal(result.pending.end, null)
  assert.equal(result.pending.status, 'incomplete')
  assert.deepEqual(result.trace, ['first:missing-end->review'])
})

test('reversed dates without evidence are never swapped or retried', () => {
  const result = processExtraction([REVERSED, FAITHFUL], null)
  assert.equal(result.reason, 'no-evidence')
  assert.deepEqual(result.trace, ['first:reversed->review'])
  assert.deepEqual([result.pending.start, result.pending.end], ['2026-03-12', '2026-03-05'])
  assert.equal(result.record, null)
})

test('one guided retry backed by evidence corrects Nerea', () => {
  const result = processExtraction([REVERSED, FAITHFUL], EVIDENCE)
  assert.equal(result.state, 'accepted')
  assert.equal(result.reason, 'corrected')
  assert.equal(result.days, 7)
  assert.equal(result.feedback, 'end must not precede start, copy both dates from the source')
  assert.deepEqual(result.trace, ['first:reversed->retry', 'retry:ok->accepted'])
})

test('a failed retry ends in review and later attempts are ignored', () => {
  const result = processExtraction([REVERSED, REVERSED, FAITHFUL], EVIDENCE)
  assert.equal(result.state, 'review')
  assert.equal(result.reason, 'retry-failed')
  assert.deepEqual(result.trace, ['first:reversed->retry', 'retry:reversed->review'])
  assert.equal(result.record, null)
})

test('a valid retry that contradicts the evidence is not accepted', () => {
  const result = processExtraction([REVERSED, out('2026-03-05', '2026-03-19')], EVIDENCE)
  assert.equal(result.state, 'review')
  assert.equal(result.reason, 'retry-unsupported')
  assert.equal(result.pending.end, '2026-03-19')
  assert.equal(result.days, null)
})

test('evidence without a second attempt still ends in review', () => {
  const result = processExtraction([out('2026-02-29', '2026-03-12')], EVIDENCE)
  assert.equal(result.state, 'review')
  assert.equal(result.reason, 'retry-missing')
  assert.equal(result.feedback, 'Use real calendar days in YYYY-MM-DD')
  assert.deepEqual(result.trace, ['first:calendar->retry'])
})

test('an ordered pair can still misquote the document', () => {
  const plausible = out('2026-03-12', '2026-03-19')
  assert.equal(classify(plausible).days, 7)
  assert.equal(processExtraction([plausible], EVIDENCE).reason, 'valid')
  assert.equal(processExtraction([REVERSED, plausible], EVIDENCE).reason, 'retry-unsupported')
})
