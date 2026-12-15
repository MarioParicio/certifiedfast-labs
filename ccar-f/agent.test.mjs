import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bookRoom, createBookingService } from './agent.mjs'

const peticion = { operationId: 'op-001', room: 'sala-azul', slot: '2026-01-15T09-10' }

test('petición completa queda confirmada con un efecto', () => {
  const service = createBookingService()
  assert.deepEqual(bookRoom(peticion, service), {
    estado: 'confirmada', operationId: 'op-001', bookingId: 'R-1', via: 'reserva'
  })
  assert.deepEqual(service.stats(), { effects: 1, calls: { reserve: 1, status: 0 } })
})

test('sin franja pide el dato y no llama al servicio', () => {
  const service = createBookingService()
  assert.deepEqual(bookRoom({ ...peticion, slot: '' }, service), { estado: 'falta_dato', campos: ['slot'] })
  assert.deepEqual(service.stats(), { effects: 0, calls: { reserve: 0, status: 0 } })
})

test('timeout tras confirmar se resuelve consultando por id', () => {
  const service = createBookingService({ reserveFault: 'timeout_after_commit' })
  assert.deepEqual(bookRoom(peticion, service), {
    estado: 'confirmada', operationId: 'op-001', bookingId: 'R-1', via: 'consulta'
  })
  assert.deepEqual(service.stats(), { effects: 1, calls: { reserve: 1, status: 1 } })
})

test('timeout con consulta incierta se detiene sin reintentar', () => {
  const service = createBookingService({ reserveFault: 'timeout_after_commit', statusFault: 'unknown' })
  assert.deepEqual(bookRoom(peticion, service), {
    estado: 'incierta', operationId: 'op-001', accion: 'detener', detalle: 'unknown'
  })
  assert.deepEqual(service.stats(), { effects: 1, calls: { reserve: 1, status: 1 } })
})

test('timeout antes de confirmar tampoco reintenta a ciegas', () => {
  const service = createBookingService({ reserveFault: 'timeout_before_commit' })
  assert.deepEqual(bookRoom(peticion, service), {
    estado: 'incierta', operationId: 'op-001', accion: 'detener', detalle: 'not_found'
  })
  assert.deepEqual(service.stats(), { effects: 0, calls: { reserve: 1, status: 1 } })
})

test('reanudar con la misma clave no repite el efecto', () => {
  const service = createBookingService({ reserveFault: 'timeout_after_commit', statusFault: 'unknown' })
  bookRoom(peticion, service)
  assert.deepEqual(bookRoom(peticion, service), {
    estado: 'confirmada', operationId: 'op-001', bookingId: 'R-1', via: 'repeticion'
  })
  assert.equal(service.stats().effects, 1)
})

test('misma clave con otra sala se rechaza', () => {
  const service = createBookingService()
  bookRoom(peticion, service)
  assert.deepEqual(bookRoom({ ...peticion, room: 'sala-roja' }, service), {
    estado: 'rechazada', operationId: 'op-001', motivo: 'IDEMPOTENCY_CONFLICT'
  })
  assert.equal(service.stats().effects, 1)
})
