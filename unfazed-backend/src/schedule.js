const { DateTime } = require('luxon')
const zone = 'Asia/Kolkata'
function expired(s) {
  return s?.status === 'reserved' && s.holdUntil <= Date.now()
}
function slots(p) {
  if (!p?.hours) return []
  const { days, start, end, duration, buffer, exceptions, blocked } = p.hours
  const unavailable = new Set(blocked)
  const now = DateTime.now().setZone(zone),
    result = []
  for (let i = 0; i < 42; i++) {
    const day = now.plus({ days: i }),
      date = day.toISODate()
    const override = exceptions?.[date]
    if (override === 'closed' || (!override && !days.includes(day.weekday)))
      continue
    const first = override || p.hours.weekly?.[day.weekday] || [start, end]
    const ranges = override ? [first] : [first, ...(p.hours.extra?.[day.weekday] || [])]
    // The weekly schedule uses India time, with a fixed UTC offset.
    const base = day.startOf('day').toMillis()
    for (const [a,b] of ranges) for (let j = a; j + duration <= b; j += duration + buffer) {
      const ms = base + j * 60000
      if (ms <= now.toMillis() || unavailable.has(ms)) continue
      if (
        !p.sessions.some(
          (s) =>
            s.status !== 'cancelled' &&
            !expired(s) &&
            s.time < ms + (duration + buffer) * 60000 &&
            s.time + (s.duration + Math.max(s.buffer, buffer)) * 60000 > ms,
        )
      )
        result.push(ms)
    }
  }
  return result
}
function matches(times, when, tz = zone) {
  const today = DateTime.now().setZone(tz)
  if (when === 'Weekends')
    return times.some(t => DateTime.fromMillis(t, { zone: tz }).weekday >= 6)
  const unit = when === 'This Week' ? 'week' : 'day'
  const start = (when === 'Tomorrow' ? today.plus({days:1}) : today).startOf(unit)
  const low = start.toMillis()
  const high = start.plus({[unit]:1}).toMillis()
  return times.some(t => t >= low && t < high)
}
function parse(d, check) {
  const weekly = {}
  if (d.weekly !== undefined) {
    check(Array.isArray(d.weekly) && d.weekly.length === 7, 'Expected seven weekdays')
    const active = []
    d.weekly.forEach((range, index) => {
      if (range === null) return
      check(Array.isArray(range) && range.length === 2 && range.every(t => typeof t === 'string'), 'Invalid weekday hours')
      active.push(index + 1)
    })
    check(active.length > 0, 'Select at least one working day')
    const [start, end] = d.weekly[active[0] - 1]
    d = { ...d, days: active.join(','), start, end }
  }
  check(
    typeof d.days === 'string' &&
      /^\s*[1-7](?:\s*,\s*[1-7])*\s*$/.test(d.days) &&
      typeof d.start === 'string' &&
      typeof d.end === 'string' &&
      ['number', 'string'].includes(typeof d.duration) &&
      ['number', 'string'].includes(typeof d.buffer) &&
      String(d.buffer).trim() &&
      (d.overrides === undefined || typeof d.overrides === 'string'),
    'Check weekdays, times, duration and overrides',
  )
  const minutes = (s) => {
    check(/^([01]\d|2[0-3]):[0-5]\d$/.test(s), 'Use HH:mm')
    return +s.slice(0, 2) * 60 + +s.slice(3)
  }
  const days = String(d.days).split(',').map(Number),
    start = minutes(d.start),
    end = minutes(d.end),
    duration = +d.duration,
    buffer = +d.buffer
  check(
    days.every((n) => Number.isInteger(n) && n >= 1 && n <= 7) &&
      [30, 45, 50, 60, 90].includes(duration) &&
      end - start >= duration &&
      Number.isInteger(buffer) &&
      buffer >= 0 &&
      buffer <= 120,
    'Check weekdays, hours and duration',
  )
  if (d.weekly) {
    for (const day of days) {
      const [a, b] = d.weekly[day - 1].map(minutes)
      check(b - a >= duration, 'Each working day must fit at least one session')
      weekly[day] = [a, b]
    }
  }
  const extra = {}
  if(d.extra !== undefined) {
    check(Array.isArray(d.extra) && d.extra.length===7,'Check additional hours')
    d.extra.forEach((ranges,i)=>{
      check(Array.isArray(ranges) && ranges.length<=3 && (!ranges.length || weekly[i+1]),'Check working periods')
      let end = weekly[i+1]?.[1]
      extra[i+1]=ranges.map(pair=>{
        check(Array.isArray(pair)&&pair.length===2&&pair.every(x=>typeof x==='string'),'Check period')
        const [a,b]=pair.map(minutes)
        check(a>=end+buffer && b-a>=duration,'Allow a full session and a buffer between periods.')
        end=b
        return [a,b]
      })
    })
  }
  const exceptions = {}
  for (const line of (d.overrides || '').trim().split('\n').filter(Boolean)) {
    const [date, a, b, extra] = line.trim().split(/\s+/)
    check(
      !extra && !(a === 'closed' && b) && !exceptions[date],
      'Use one time range or closed per date',
    )
    check(
      /^\d{4}-\d{2}-\d{2}$/.test(date) && DateTime.fromISO(date).isValid,
      'Check override dates',
    )
    if (a === 'closed') exceptions[date] = a
    else {
      check(minutes(b) - minutes(a) >= duration, 'Override too short')
      exceptions[date] = [minutes(a), minutes(b)]
    }
  }
  return {
    ...Object.fromEntries(
      ['days', 'start', 'end', 'duration', 'buffer', 'overrides'].map((k) => [
        k,
        d[k],
      ]),
    ),
    days,
    start,
    end,
    buffer,
    duration,
    ...(d.weekly ? { weekly } : {}),
    ...(d.extra ? {extra} : {}),
    exceptions,
    blocked: [],
  }
}
module.exports = { slots, matches, parse, expired }

