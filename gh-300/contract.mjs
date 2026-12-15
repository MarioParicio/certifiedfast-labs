// Contrato compartido por total.test.mjs y solution/total.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'

export const cases = [
  {
    name: 'control con cantidad 1',
    lines: [{ priceCents: 350, qty: 1 }, { priceCents: 150, qty: 1 }],
    expected: 500
  },
  {
    name: 'cantidad 2 en la primera línea',
    lines: [{ priceCents: 350, qty: 2 }, { priceCents: 150, qty: 1 }],
    expected: 850
  },
  {
    name: 'factura vacía devuelve 0',
    lines: [],
    expected: 0
  }
]

export function runContract(totalCents) {
  for (const c of cases) {
    test(c.name, () => {
      assert.equal(totalCents(c.lines), c.expected)
    })
  }
}
