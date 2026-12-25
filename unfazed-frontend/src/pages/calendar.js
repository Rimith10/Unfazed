export const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
const dates = new Map()
function formatter(timeZone) {
 if (!dates.has(timeZone)) dates.set(timeZone, new Intl.DateTimeFormat('en-CA', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}))
 return dates.get(timeZone)
}

export function dateKey(time, timeZone = zone) {
  const parts = Object.fromEntries(
    formatter(timeZone).formatToParts(time).map((p) => [p.type, p.value]),
  )
  return [parts.year, parts.month, parts.day].join('-')
}

export function timeLabel(time, timeZone = zone) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true, timeZoneName: 'shortOffset',
  }).format(time)
}

export function groupAvailable(times, now = Date.now(), timeZone = zone) {
  const result = {}
  for (const t of [...new Set(times.map(Number))]
    .filter((t) => Number.isFinite(t) && t > now)
    .sort((a, b) => a - b)) {
    const key = dateKey(t, timeZone)
    ;(result[key] ||= []).push(t)
  }
  return result
}

export function monthOffset(month, offset) {
  const [year, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(year, m - 1 + offset, 1))
  return d.toISOString().slice(0, 7)
}

export function monthCells(month) {
  const [year, m] = month.split('-').map(Number)
  const start = new Date(Date.UTC(year, m - 1, 1))
  const blanks = (start.getUTCDay() + 6) % 7
  const count = new Date(Date.UTC(year, m, 0)).getUTCDate()
  return [
    ...Array(blanks).fill(null),
    ...Array.from(
      { length: count },
      (_, i) => month + '-' + String(i + 1).padStart(2, '0'),
    ),
  ]
}
