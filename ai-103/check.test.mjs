import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validar, validarLote, formatEur } from './check.mjs'

const facturas = JSON.parse(readFileSync(new URL('./facturas.json', import.meta.url), 'utf8'))

test('F1 cuadra y queda en ok', () => {
  assert.deepEqual(validar(facturas[0]), { id: 'F1', estado: 'ok', motivos: [] })
})

test('F2 sin total queda para revisar', () => {
  assert.deepEqual(validar(facturas[1]), {
    id: 'F2',
    estado: 'revisar',
    motivos: [{ codigo: 'falta', campo: 'totalCents' }]
  })
})

test('F3 con total que no coincide queda para revisar', () => {
  const r = validar(facturas[2])
  assert.equal(r.estado, 'revisar')
  assert.deepEqual(r.motivos, [
    { codigo: 'descuadre', campo: 'totalCents', esperado: 12100, recibido: 12500, diferencia: 400 }
  ])
})

test('un importe en euros con decimales no se acepta como céntimos', () => {
  const r = validar({ id: 'X1', currency: 'EUR', subtotalCents: 10000, taxCents: 2100, totalCents: 121.5 })
  assert.deepEqual(r.motivos, [{ codigo: 'no_centimos', campo: 'totalCents', recibido: 121.5 }])
})

test('otra moneda queda para revisar', () => {
  const r = validar({ ...facturas[0], id: 'X2', currency: 'USD' })
  assert.equal(r.estado, 'revisar')
  assert.deepEqual(r.motivos, [{ codigo: 'moneda', esperado: 'EUR', recibido: 'USD' }])
})

test('validarLote conserva el orden y no modifica la entrada', () => {
  const copia = structuredClone(facturas)
  assert.deepEqual(validarLote(facturas).map((r) => r.estado), ['ok', 'revisar', 'revisar'])
  assert.deepEqual(facturas, copia)
})

test('formatEur solo formatea céntimos enteros', () => {
  assert.equal(formatEur(12100), '121,00 EUR')
  assert.equal(formatEur(400), '4,00 EUR')
  assert.equal(formatEur(-5), '-0,05 EUR')
  assert.throws(() => formatEur(121.5), TypeError)
})
