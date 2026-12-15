// Replay-safe points consumer, an in-memory simulation
// Each committed step is a pure transition from one frozen state to the next

function freezeState(balances, processed) {
  return Object.freeze({
    balances: Object.freeze({ ...balances }),
    processed: Object.freeze({ ...processed })
  })
}

export function createState(balances = {}) {
  for (const [customerId, points] of Object.entries(balances)) {
    if (!Number.isSafeInteger(points)) throw new TypeError(`Balance of ${customerId} must be a safe integer`)
  }
  return freezeState(balances, {})
}

export function balanceOf(state, customerId) {
  return Object.hasOwn(state.balances, customerId) ? state.balances[customerId] : 0
}

// A JSON array keeps each part separate even when values contain ':' or '|'
export function businessKey(orderId, movementId) {
  return JSON.stringify([String(orderId), String(movementId)])
}

// Business payload only, deliveryId is transport metadata and is left out on purpose
export function payloadFingerprint({ customerId, points }) {
  return JSON.stringify([String(customerId), points])
}

function validate(delivery) {
  const { deliveryId, orderId, movementId, customerId, points } = delivery ?? {}
  for (const [name, value] of Object.entries({ deliveryId, orderId, movementId, customerId })) {
    if (typeof value !== 'string' || value === '') throw new TypeError(`${name} must be a non-empty string`)
  }
  if (!Number.isSafeInteger(points) || points <= 0) throw new RangeError('points must be a positive safe integer')
}

// Pure transition for one committed step, the input state is never modified
export function applyDelivery(state, delivery) {
  validate(delivery)
  const key = businessKey(delivery.orderId, delivery.movementId)
  const fingerprint = payloadFingerprint(delivery)
  if (Object.hasOwn(state.processed, key)) {
    const outcome = state.processed[key] === fingerprint ? 'duplicate' : 'conflict'
    return { state, outcome, key }
  }
  const total = balanceOf(state, delivery.customerId) + delivery.points
  if (!Number.isSafeInteger(total)) throw new RangeError('Balance exceeds the safe integer range')
  const balances = { ...state.balances, [delivery.customerId]: total }
  const processed = { ...state.processed, [key]: fingerprint }
  return { state: freezeState(balances, processed), outcome: 'applied', key }
}

// Settlement the consumer would send back to the queue for each outcome
const SETTLEMENT = Object.freeze({ applied: 'complete', duplicate: 'complete', conflict: 'deadLetter' })

// One delivery attempt. A crash before commit throws away the computed state
// and settles nothing, so the queue redelivers once the lock expires
export function attempt(state, delivery, { crashBeforeCommit = false } = {}) {
  const result = applyDelivery(state, delivery)
  if (crashBeforeCommit) return { state, outcome: 'crashed', key: result.key, settlement: null }
  return { ...result, settlement: SETTLEMENT[result.outcome] }
}

// Folds attempts in order and records the outcome of every delivery id
export function replay(state, steps) {
  const log = []
  let current = state
  for (const { delivery, crashBeforeCommit = false } of steps) {
    const result = attempt(current, delivery, { crashBeforeCommit })
    log.push(Object.freeze({ deliveryId: delivery.deliveryId, outcome: result.outcome, settlement: result.settlement }))
    current = result.state
  }
  return { state: current, log: Object.freeze(log) }
}
