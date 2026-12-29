import { fileURLToPath } from 'node:url'
import path from 'node:path'

// One row per room and day. All data is fictional.
export const OCCUPANCY = [
  { room: 'A', date: '2026-11-09', seats: 60, occupied: 18 },
  { room: 'B', date: '2026-11-09', seats: 40, occupied: 12 },
  { room: 'A', date: '2026-11-10', seats: 60, occupied: 30 },
  { room: 'B', date: '2026-11-10', seats: 40, occupied: 10 },
]

// A filter context is a plain object, such as { room: 'A', date: '2026-11-09' }.
export function sum(rows, column, context) {
  return rows
    .filter((row) => Object.entries(context).every(([key, value]) => row[key] === value))
    .reduce((total, row) => total + row[column], 0)
}

// REMOVEFILTERS ( Room ) drops one key. REMOVEFILTERS ( ) drops them all.
export function removeFilters(context, ...keys) {
  if (keys.length === 0) return {}
  return Object.fromEntries(Object.entries(context).filter(([key]) => !keys.includes(key)))
}

// DIVIDE returns blank instead of an error when the denominator is zero.
export const divide = (numerator, denominator) => (denominator === 0 ? null : numerator / denominator)

export const MEASURES = {
  'occupancy': (rows, ctx) => divide(sum(rows, 'occupied', ctx), sum(rows, 'seats', ctx)),
  'share, room removed': (rows, ctx) => divide(sum(rows, 'occupied', ctx), sum(rows, 'occupied', removeFilters(ctx, 'room'))),
  'share, all removed': (rows, ctx) => divide(sum(rows, 'occupied', ctx), sum(rows, 'occupied', removeFilters(ctx))),
  'mixed denominator': (rows, ctx) => divide(sum(rows, 'occupied', ctx), sum(rows, 'seats', removeFilters(ctx, 'room'))),
}

export function evaluate(slicer, rows = OCCUPANCY) {
  const rooms = [...new Set(rows.map((row) => row.room))]
  return Object.entries(MEASURES).map(([name, measure]) => {
    const values = rooms.map((room) => measure(rows, { ...slicer, room }))
    return { name, values, rowSum: values.reduce((total, value) => total + (value ?? 0), 0) }
  })
}

const percent = (value) => (value === null ? '(blank)' : `${(value * 100).toFixed(1)}%`)

export function report(slicer) {
  const label = slicer.date ?? 'no date selected'
  const lines = [label, `${'measure'.padEnd(22)}${'Room A'.padStart(9)}${'Room B'.padStart(9)}${'sum'.padStart(9)}`]
  for (const { name, values, rowSum } of evaluate(slicer)) {
    lines.push(name.padEnd(22) + [...values, rowSum].map((value) => percent(value).padStart(9)).join(''))
  }
  return lines.join('\n')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log([{ date: '2026-11-09' }, { date: '2026-11-10' }, {}].map(report).join('\n\n'))
}
