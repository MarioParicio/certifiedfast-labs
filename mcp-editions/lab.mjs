// Library tools and an agent decision boundary, simulated in plain JavaScript.
// No real MCP server, MCP SDK or ISBN is involved. DEMO-* values are dummy IDs.

const record = (id, author, year, features, available) => Object.freeze({
  id, title: 'La casa del faro', author, year, features: Object.freeze(features), available,
})

// Same order as the case. Vidal's year is not stated there, so it stays null.
export const CATALOG = Object.freeze([
  record('DEMO-B', 'Tomás Vidal', null, [], 0),
  record('DEMO-A', 'Lucía Arnal', 2015, [], 3),
  record('DEMO-C', 'Lucía Arnal', 2023, ['illustrated'], 1),
])

export const PAGE_SIZE = 5

const norm = (text) => String(text).trim().toLowerCase()

const label = (c) => [c.id, c.author, c.year ?? 'year not stated', ...c.features].join(' | ')

// Tool 1. Required title, optional author and year. Returns candidates, never stock.
export function searchByTitle({ title, author, year } = {}, catalog = CATALOG) {
  if (typeof title !== 'string' || title.trim() === '') throw new TypeError('title is required')
  const matches = catalog.filter((r) =>
    norm(r.title) === norm(title) &&
    (author === undefined || norm(r.author).includes(norm(author))) &&
    (year === undefined || r.year === year))
  const items = matches.slice(0, PAGE_SIZE).map((r) => ({
    id: r.id, title: r.title, author: r.author, year: r.year, features: [...r.features],
  }))
  let notice = null
  if (matches.length === 0) notice = `No matches for "${title}". Check spelling or remove filters.`
  else if (matches.length > PAGE_SIZE) {
    notice = `Showing ${PAGE_SIZE} of ${matches.length} matches. Add author or year to narrow.`
  }
  return { total: matches.length, items, notice }
}

// Tool 2. Exactly one ID in, availability of that single edition out.
export function stockById(id, catalog = CATALOG) {
  if (typeof id !== 'string') throw new TypeError('stockById accepts exactly one ID string')
  const hits = catalog.filter((r) => r.id === id)
  if (hits.length > 1) throw new Error(`ID ${id} is not unique`)
  if (hits.length === 0) return { id, found: false, available: null }
  return { id, found: true, available: hits[0].available }
}

// Agent boundary. Filter with what the user said, ask while editions remain,
// and sum several editions only when an author total was expressly requested.
export function decide(request = {}, catalog = CATALOG) {
  const { title, author, year, feature, authorTotal = false } = request
  const calls = ['search']
  const result = searchByTitle({ title, author, year }, catalog)
  if (result.total === 0) return { action: 'report-none', message: result.notice, calls }
  if (result.total > result.items.length) {
    return { action: 'ask', question: result.notice, options: result.items.map(label), calls }
  }
  const items = feature ? result.items.filter((c) => c.features.includes(feature)) : result.items
  if (items.length === 0) return { action: 'report-none', message: `No edition is marked ${feature}.`, calls }
  const oneAuthor = new Set(items.map((c) => c.author)).size === 1
  if (items.length > 1 && !(authorTotal && author !== undefined && oneAuthor)) {
    return { action: 'ask', question: 'Which edition do you mean?', options: items.map(label), calls }
  }
  let available = 0
  for (const c of items) {
    calls.push(`stock ${c.id}`)
    available += stockById(c.id, catalog).available
  }
  return { action: 'answer', ids: items.map((c) => c.id), available, calls }
}
