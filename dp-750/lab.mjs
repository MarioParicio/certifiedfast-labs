// Pre-merge planner for a Delta-style upsert, modelled in plain JavaScript.
// Times are HH:MM strings inside one fixed day, with minute precision.

const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/

export function toMinutes(hhmm) {
  const match = typeof hhmm === 'string' && CLOCK.exec(hhmm)
  if (!match) throw new RangeError(`Invalid HH:MM time: ${hhmm}`)
  return Number(match[1]) * 60 + Number(match[2])
}

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
const bySku = (a, b) => compare(a.sku, b.sku)
const byRow = (a, b) =>
  bySku(a, b) || compare(a.stock, b.stock) || compare(a.updatedAt, b.updatedAt)

// SELECT DISTINCT sku, stock, updatedAt FROM batch
function checkItem(sku, stock) {
  if (typeof sku !== 'string' || !sku.trim()) throw new TypeError('SKU must be a nonempty string')
  if (!Number.isSafeInteger(stock) || stock < 0) throw new RangeError('Expected a nonnegative integer stock count')
}

export function dedupe(batch) {
  const seen = new Map()
  for (const { sku, stock, updatedAt } of batch) {
    checkItem(sku, stock)
    toMinutes(updatedAt)
    const key = JSON.stringify([sku, stock, updatedAt])
    if (!seen.has(key)) seen.set(key, { sku, stock, updatedAt })
  }
  return [...seen.values()].sort(byRow)
}

// RANK() OVER (PARTITION BY sku ORDER BY updatedAt DESC), keeping rank 1 with its ties
export function latestPerKey(rows) {
  const groups = new Map()
  for (const row of rows) {
    const minutes = toMinutes(row.updatedAt)
    const group = groups.get(row.sku)
    if (!group || minutes > group.minutes) groups.set(row.sku, { minutes, rows: [row] })
    else if (minutes === group.minutes) group.rows.push(row)
  }
  return groups
}

// Plans and applies the MERGE without mutating target or batch.
export function planMerge(target, batch) {
  const current = new Map()
  for (const { sku, stock } of target) {
    checkItem(sku, stock)
    if (current.has(sku)) throw new Error(`Duplicate target key: ${sku}`)
    current.set(sku, stock)
  }
  const distinct = dedupe(batch)
  const upserts = []
  const quarantine = []
  let latestRows = 0
  for (const [sku, group] of latestPerKey(distinct)) {
    latestRows += group.rows.length
    // COUNT(*) OVER (PARTITION BY sku) > 1 means the latest tie cannot be resolved
    if (group.rows.length === 1) upserts.push({ sku, stock: group.rows[0].stock })
    else quarantine.push(...group.rows)
  }
  upserts.sort(bySku)
  quarantine.sort(byRow)

  // WHEN MATCHED THEN UPDATE, WHEN NOT MATCHED THEN INSERT, no delete clause
  const next = new Map(current)
  let matched = 0
  for (const { sku, stock } of upserts) {
    if (current.has(sku)) matched += 1
    next.set(sku, stock)
  }
  const inventory = [...next].map(([sku, stock]) => ({ sku, stock })).sort(bySku)
  return {
    upserts,
    quarantine,
    inventory,
    stats: {
      batchRows: batch.length,
      distinctRows: distinct.length,
      latestRows,
      matched,
      inserted: upserts.length - matched,
      unchanged: current.size - matched,
    },
  }
}
