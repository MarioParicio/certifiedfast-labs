// Validation lab for a fictional internship period extractor
// Shape, calendar and chronology are separate layers. A small state machine decides.

const KEYS = ['student', 'start', 'end', 'status']
const ISO = /^\d{4}-\d{2}-\d{2}$/

export const HINTS = {
  shape: 'Return exactly student, start, end and status with YYYY-MM-DD dates',
  calendar: 'Use real calendar days in YYYY-MM-DD',
  'missing-end': 'Fill end only with the date stated in the source',
  reversed: 'end must not precede start, copy both dates from the source',
}

export const isLeapYear = (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0

export function daysInMonth(year, month) {
  if (month === 2) return isLeapYear(year) ? 29 : 28
  return [4, 6, 9, 11].includes(month) ? 30 : 31
}

export function isCalendarDay(text) {
  if (typeof text !== 'string' || !ISO.test(text)) return false
  const [year, month, day] = text.split('-').map(Number)
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
}

// Days since 1970-01-01 in the proleptic Gregorian calendar, integer math only
export function dayNumber(text) {
  const [year, month, day] = text.split('-').map(Number)
  const y = month <= 2 ? year - 1 : year
  const era = Math.floor(y / 400)
  const yoe = y - era * 400
  const doy = Math.floor((153 * (month > 2 ? month - 3 : month + 9) + 2) / 5) + day - 1
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy
  return era * 146097 + doe - 719468
}

// Layer 1, the contract. Formats are checked as patterns only.
export function checkShape(raw) {
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    return { ok: false, errors: ['not-json'] }
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) return { ok: false, errors: ['not-object'] }
  const errors = Object.keys(data).filter((key) => !KEYS.includes(key)).map((key) => `extra:${key}`)
  const missing = KEYS.filter((key) => !Object.hasOwn(data, key)).map((key) => `missing:${key}`)
  if (missing.length > 0) return { ok: false, errors: [...errors, ...missing] }
  if (typeof data.student !== 'string' || data.student.trim() === '') errors.push('type:student')
  if (typeof data.start !== 'string' || !ISO.test(data.start)) errors.push('format:start')
  if (data.end !== null && (typeof data.end !== 'string' || !ISO.test(data.end))) errors.push('format:end')
  if (data.status !== 'complete' && data.status !== 'incomplete') errors.push('enum:status')
  else if ((data.end === null) !== (data.status === 'incomplete')) errors.push('status-mismatch')
  return errors.length > 0 ? { ok: false, errors } : { ok: true, data }
}

// Layers 2 and 3, real calendar days and then chronology
export function classify(raw) {
  const shape = checkShape(raw)
  if (!shape.ok) return { kind: 'shape', errors: shape.errors }
  const { data } = shape
  const bad = ['start', 'end'].filter((key) => data[key] !== null && !isCalendarDay(data[key]))
  if (bad.length > 0) return { kind: 'calendar', errors: bad.map((key) => `calendar:${key}`) }
  if (data.end === null) return { kind: 'missing-end', data }
  const days = dayNumber(data.end) - dayNumber(data.start)
  return days < 0 ? { kind: 'reversed', data, days } : { kind: 'ok', data, days }
}

const hasPreciseEvidence = (evidence) => isCalendarDay(evidence?.start) && isCalendarDay(evidence?.end)

// States are first, retry, accepted and review
export function step(state, check, evidence) {
  if (check.kind === 'ok' && state === 'first') return { to: 'accepted', reason: 'valid' }
  if (check.kind === 'ok') {
    const supported = check.data.start === evidence.start && check.data.end === evidence.end
    return supported ? { to: 'accepted', reason: 'corrected' } : { to: 'review', reason: 'retry-unsupported' }
  }
  if (state === 'retry') return { to: 'review', reason: 'retry-failed' }
  if (hasPreciseEvidence(evidence)) return { to: 'retry', reason: 'retry', hint: HINTS[check.kind] }
  return { to: 'review', reason: check.kind === 'missing-end' ? 'end-unavailable' : 'no-evidence' }
}

function finish(state, reason, check, trace, feedback) {
  const accepted = state === 'accepted'
  return {
    state,
    reason,
    trace,
    feedback,
    record: accepted ? check.data : null,
    days: accepted ? check.days : null,
    pending: accepted ? null : (check.data ?? null),
    errors: check.errors ?? [],
  }
}

// Reads at most two attempts, the original and one corrected attempt
export function processExtraction(attempts, evidence) {
  const trace = []
  let state = 'first'
  let feedback = null
  for (const raw of attempts.slice(0, 2)) {
    const check = classify(raw)
    const move = step(state, check, evidence)
    trace.push(`${state}:${check.kind}->${move.to}`)
    if (move.to !== 'retry') return finish(move.to, move.reason, check, trace, feedback)
    state = 'retry'
    feedback = move.hint
  }
  return finish('review', 'retry-missing', { kind: 'none' }, trace, feedback)
}
