// Simulación determinista sin modelo de lenguaje.

function timeoutError() {
  const error = new Error('Tiempo de espera agotado')
  error.code = 'TIMEOUT'
  return error
}

export function createBookingService({ reserveFault = null, statusFault = null } = {}) {
  const operations = new Map()
  const calls = { reserve: 0, status: 0 }
  let effects = 0
  let pendingFault = reserveFault

  function reserve({ operationId, room, slot }) {
    calls.reserve += 1
    const previous = operations.get(operationId)
    if (previous) {
      if (previous.room !== room || previous.slot !== slot) {
        return { ok: false, code: 'IDEMPOTENCY_CONFLICT', operationId }
      }
      return { ...previous, replayed: true }
    }
    const fault = pendingFault
    pendingFault = null
    if (fault === 'timeout_before_commit') {
      throw timeoutError()
    }
    effects += 1
    const record = { ok: true, operationId, room, slot, bookingId: `R-${effects}` }
    operations.set(operationId, record)
    if (fault === 'timeout_after_commit') {
      throw timeoutError()
    }
    return { ...record, replayed: false }
  }

  function status(operationId) {
    calls.status += 1
    if (statusFault === 'unknown') {
      return { status: 'unknown' }
    }
    const record = operations.get(operationId)
    return record ? { status: 'confirmed', bookingId: record.bookingId } : { status: 'not_found' }
  }

  function stats() {
    return { effects, calls: { ...calls } }
  }

  return { reserve, status, stats }
}

const REQUIRED = ['operationId', 'room', 'slot']

export function bookRoom(request, service) {
  const campos = REQUIRED.filter(
    (campo) => typeof request[campo] !== 'string' || request[campo].trim() === ''
  )
  if (campos.length > 0) {
    return { estado: 'falta_dato', campos }
  }
  const { operationId, room, slot } = request
  try {
    const result = service.reserve({ operationId, room, slot })
    if (!result.ok) {
      return { estado: 'rechazada', operationId, motivo: result.code }
    }
    return {
      estado: 'confirmada',
      operationId,
      bookingId: result.bookingId,
      via: result.replayed ? 'repeticion' : 'reserva'
    }
  } catch (error) {
    if (error.code !== 'TIMEOUT') {
      throw error
    }
  }
  const consulta = service.status(operationId)
  if (consulta.status === 'confirmed') {
    return { estado: 'confirmada', operationId, bookingId: consulta.bookingId, via: 'consulta' }
  }
  return { estado: 'incierta', operationId, accion: 'detener', detalle: consulta.status }
}
