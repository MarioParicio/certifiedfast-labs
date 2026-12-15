import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseCsv, leftJoin, sumImporte, reconcile } from './reconcile.mjs'

const leer = (nombre) => readFileSync(new URL(nombre, import.meta.url), 'utf8')
const ventas = parseCsv(leer('./ventas.csv'), ['importe'])
const devoluciones = parseCsv(leer('./devoluciones.csv'), ['reembolso'])

test('lee ambos CSV con enteros', () => {
  assert.deepEqual(ventas, [
    { venta: 'V1', producto: 'A', importe: 100 },
    { venta: 'V2', producto: 'A', importe: 60 },
    { venta: 'V3', producto: 'B', importe: 80 }
  ])
  assert.deepEqual(devoluciones.map((d) => d.reembolso), [10, 15, 20])
})

test('la unión externa izquierda duplica V1 y suma 340', () => {
  const unidas = leftJoin(ventas, devoluciones)
  assert.equal(unidas.length, 4)
  assert.equal(unidas.filter((r) => r.venta === 'V1').length, 2)
  assert.deepEqual(unidas.find((r) => r.venta === 'V2'), {
    venta: 'V2', producto: 'A', importe: 60, devolucion: null, reembolso: null
  })
  assert.equal(sumImporte(unidas), 340)
  assert.equal(sumImporte(ventas), 240)
})

test('cálculo corregido por producto y total neto', () => {
  assert.deepEqual(reconcile(ventas, devoluciones), {
    porProducto: {
      A: { ventas: 160, reembolsos: 25, neto: 135 },
      B: { ventas: 80, reembolsos: 20, neto: 60 }
    },
    total: { ventas: 240, reembolsos: 45, neto: 195 }
  })
})

test('rechaza devoluciones sin venta y valores no enteros', () => {
  assert.throws(
    () => reconcile(ventas, [{ devolucion: 'D9', venta: 'V9', reembolso: 5 }]),
    /Devolución sin venta V9/
  )
  assert.throws(() => parseCsv('venta,producto,importe\nV1,A,10.5', ['importe']), /Valor no entero/)
})
