import { fileURLToPath } from 'node:url'
import path from 'node:path'

// Teaching model of Azure Storage redundancy. Times are minutes. It is not a simulator of the service.
export const OPTIONS = {
  'LRS': { zones: 1, secondary: false, read: false },
  'ZRS': { zones: 3, secondary: false, read: false },
  'GRS': { zones: 1, secondary: true, read: false },
  'RA-GRS': { zones: 1, secondary: true, read: true },
  'GZRS': { zones: 3, secondary: true, read: false },
  'RA-GZRS': { zones: 3, secondary: true, read: true },
}

export const DAY = 24 * 60
export const CASE = {
  lagMinutes: 10,
  softDeleteDays: 14,
  now: 100 * DAY,
  events: [
    { at: 0, type: 'write', blob: 'winter-route.pdf', version: 1 },
    { at: 98 * DAY, type: 'delete', blob: 'winter-route.pdf' },
    { at: 100 * DAY - 3, type: 'write', blob: 'spring-route.pdf', version: 1 },
  ],
}

function option(name) {
  if (!Object.hasOwn(OPTIONS, name)) throw new RangeError(`unknown option ${name}`)
  return OPTIONS[name]
}

// Live blobs once every event up to `until` has been applied. Deletes are events like any other.
export function liveBlobs(events, until) {
  const live = new Map()
  for (const event of [...events].sort((a, b) => a.at - b.at)) {
    if (event.at > until) break
    if (event.type === 'write') live.set(event.blob, event.version)
    else live.delete(event.blob)
  }
  return live
}

export const primary = (scenario) => liveBlobs(scenario.events, scenario.now)

// The secondary replays the same events, later. That is why a delete arrives too.
export function secondary(scenario, name) {
  return option(name).secondary ? liveBlobs(scenario.events, scenario.now - scenario.lagMinutes) : null
}

// What a client can read right after an outage, before any failover.
// A zone outage here means the zone that holds the datacenter of an LRS or GRS primary.
export function readableDuring(scenario, name, outage) {
  const { zones, read } = option(name)
  if (outage === 'none' || outage === 'rack') return 'primary'
  if (outage === 'zone') return zones > 1 ? 'primary' : read ? 'secondary' : 'nothing'
  if (outage === 'region') return read ? 'secondary' : 'nothing'
  throw new RangeError(`unknown outage ${outage}`)
}

// Unplanned failover promotes the secondary. Writes that had not been copied are lost.
export function failover(scenario, name) {
  const copy = secondary(scenario, name)
  if (!copy) return null
  const before = primary(scenario)
  return { live: copy, lost: [...before.keys()].filter((blob) => copy.get(blob) !== before.get(blob)) }
}

// Soft delete is a retention rule, separate from redundancy.
export function softDeleteCanRestore(scenario, blob) {
  if (primary(scenario).has(blob)) return false
  const last = scenario.events.filter((e) => e.blob === blob && e.type === 'delete' && e.at <= scenario.now).at(-1)
  return Boolean(last) && scenario.now - last.at <= scenario.softDeleteDays * DAY
}

export function report(scenario = CASE) {
  const winter = 'winter-route.pdf'
  const lines = [`${'option'.padEnd(9)}${'zone outage'.padEnd(13)}${'region outage'.padEnd(15)}${'deleted map readable there'.padEnd(26)}lost in failover`]
  for (const name of Object.keys(OPTIONS)) {
    const copy = secondary(scenario, name)
    const after = failover(scenario, name)
    lines.push(
      name.padEnd(9) +
        readableDuring(scenario, name, 'zone').padEnd(13) +
        readableDuring(scenario, name, 'region').padEnd(15) +
        (copy ? (copy.has(winter) ? 'yes' : 'no') : 'no secondary').padEnd(26) +
        (after ? after.lost.join(', ') || 'nothing' : 'no failover'),
    )
  }
  lines.push('', `Soft delete can restore ${winter}: ${softDeleteCanRestore(scenario, winter) ? 'yes' : 'no'}`)
  return lines.join('\n')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(report())
