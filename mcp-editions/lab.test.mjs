import test from 'node:test'
import assert from 'node:assert/strict'
import { CATALOG, PAGE_SIZE, searchByTitle, stockById, decide } from './lab.mjs'

const TITLE = 'La casa del faro'
const B = 'DEMO-B | Tomás Vidal | year not stated'
const A = 'DEMO-A | Lucía Arnal | 2015'
const C = 'DEMO-C | Lucía Arnal | 2023 | illustrated'

test('title search lists every edition in catalog order without stock', () => {
  const r = searchByTitle({ title: '  la CASA del faro ' })
  assert.equal(r.total, 3)
  assert.deepEqual(r.items.map((c) => c.id), ['DEMO-B', 'DEMO-A', 'DEMO-C'])
  assert.equal(r.notice, null)
  assert.equal(Object.hasOwn(r.items[0], 'available'), false)
})

test('a request for the Arnal novel asks which edition before any stock call', () => {
  assert.deepEqual(decide({ title: TITLE, author: 'Arnal' }), {
    action: 'ask', question: 'Which edition do you mean?', options: [A, C], calls: ['search'],
  })
})

test('an explicit author total sums A and C and ignores Vidal', () => {
  assert.deepEqual(decide({ title: TITLE, author: 'Arnal', authorTotal: true }), {
    action: 'answer', ids: ['DEMO-A', 'DEMO-C'], available: 4,
    calls: ['search', 'stock DEMO-A', 'stock DEMO-C'],
  })
})

test('a total request without an author still asks', () => {
  const d = decide({ title: TITLE, authorTotal: true })
  assert.equal(d.action, 'ask')
  assert.deepEqual(d.options, [B, A, C])
  assert.deepEqual(d.calls, ['search'])
})

test('distinguishing details select exactly one edition', () => {
  assert.deepEqual(decide({ title: TITLE, feature: 'illustrated' }), {
    action: 'answer', ids: ['DEMO-C'], available: 1, calls: ['search', 'stock DEMO-C'],
  })
  assert.equal(decide({ title: TITLE, author: 'Arnal', year: 2015 }).available, 3)
  assert.equal(decide({ title: TITLE, year: 2023 }).available, 1)
})

test('zero matches return an empty list with an explicit notice', () => {
  assert.deepEqual(searchByTitle({ title: 'El faro de la casa' }), {
    total: 0, items: [], notice: 'No matches for "El faro de la casa". Check spelling or remove filters.',
  })
  assert.deepEqual(decide({ title: TITLE, author: 'Arnal', year: 1999 }), {
    action: 'report-none',
    message: 'No matches for "La casa del faro". Check spelling or remove filters.',
    calls: ['search'],
  })
  assert.deepEqual(decide({ title: TITLE, author: 'Vidal', feature: 'illustrated' }), {
    action: 'report-none', message: 'No edition is marked illustrated.', calls: ['search'],
  })
})

test('many homonyms are truncated with a total and a hint to filter', () => {
  const poems = Array.from({ length: 12 }, (_, i) => ({
    id: `DEMO-P${String(i + 1).padStart(2, '0')}`, title: 'Poemas', author: `Autor ${i + 1}`,
    year: 2000 + i, features: [], available: i,
  }))
  const r = searchByTitle({ title: 'Poemas' }, poems)
  assert.equal(r.total, 12)
  assert.equal(r.items.length, PAGE_SIZE)
  assert.equal(r.notice, 'Showing 5 of 12 matches. Add author or year to narrow.')
  const d = decide({ title: 'Poemas', authorTotal: true }, poems)
  assert.equal(d.action, 'ask')
  assert.equal(d.question, r.notice)
  assert.deepEqual(d.calls, ['search'])
  assert.equal(decide({ title: 'Poemas', author: 'Autor 1' }, poems).options.length, 4)
  assert.deepEqual(decide({ title: 'Poemas', year: 2011 }, poems), {
    action: 'answer', ids: ['DEMO-P12'], available: 11, calls: ['search', 'stock DEMO-P12'],
  })
})

test('reversed catalog order changes the listing but not the decision', () => {
  const reversed = [...CATALOG].reverse()
  const d = decide({ title: TITLE, author: 'Arnal' }, reversed)
  assert.equal(d.action, 'ask')
  assert.deepEqual(d.options, [C, A])
  assert.equal(decide({ title: TITLE, author: 'Arnal', authorTotal: true }, reversed).available, 4)
  assert.equal(decide({ title: TITLE, feature: 'illustrated' }, reversed).available, 1)
})

test('unavailable, unknown and malformed stock lookups stay explicit', () => {
  assert.deepEqual(stockById('DEMO-B'), { id: 'DEMO-B', found: true, available: 0 })
  assert.deepEqual(decide({ title: TITLE, author: 'Vidal' }), {
    action: 'answer', ids: ['DEMO-B'], available: 0, calls: ['search', 'stock DEMO-B'],
  })
  assert.deepEqual(stockById('DEMO-Z'), { id: 'DEMO-Z', found: false, available: null })
  assert.throws(() => stockById(['DEMO-A', 'DEMO-C']), TypeError)
  assert.throws(() => stockById('DEMO-A', [CATALOG[1], CATALOG[1]]), /not unique/)
})
