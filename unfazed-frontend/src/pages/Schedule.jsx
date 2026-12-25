import Loading from '../Loading'
import { Choice } from '../Choice'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { Intake } from './Intake'
import { local, clock, reload } from './utils'
import { Form } from './Form'
import {
  zone,
  dateKey,
  groupAvailable,
  monthCells,
  monthOffset,
  timeLabel,
} from './calendar'
export function Hours({ p }) {
  const h = p.hours || {}
  const weekdays = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ]
  const [extra, periods] = useState(() =>
    weekdays.map((_, i) =>
      (h.extra?.[i + 1] || []).map((pair) => pair.map(clock)),
    ),
  )
  const [active, setActive] = useState(() => h.days ?? [1, 2, 3, 4, 5])
  return (
    <section>
      <h2 id="hours">Weekly hours · India time</h2>
      <Form
        label="Save hours & reset individual blocks"
        save={async (d) => {
          if (!active.length) throw Error('Select at least one working day.')
          const weekly = weekdays.map((name, i) => {
            if (!active.includes(i + 1)) return null
            const a = d['start' + i],
              b = d['end' + i]
            const mins = (t) =>
              Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
            if (mins(b) - mins(a) < Number(d.duration))
              throw Error(name + ' must fit at least one session.')
            return [a, b]
          })
          await api('/hours', {
            weekly,
            extra: extra.map((ranges, i) => (weekly[i] ? ranges : [])),
            duration: d.duration,
            buffer: d.buffer,
            overrides: d.overrides,
          })
          reload()
        }}
      >
        <div style={{ display: 'grid', gap: 4 }}>
          {weekdays.map((name, i) => {
            const on = active.includes(i + 1)
            const range = h.weekly?.[i + 1] ?? [h.start ?? 600, h.end ?? 1020]
            return (
              <div
                key={name}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 12,
                  borderBottom: '1px solid #dce6de',
                  padding: '12px 0',
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    minWidth: 138,
                    margin: 0,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    style={{ width: 19, height: 19, accentColor: '#225740' }}
                    onChange={() =>
                      setActive(
                        on
                          ? active.filter((n) => n !== i + 1)
                          : [...active, i + 1],
                      )
                    }
                  />
                  {name}
                </label>
                {!on && <span>Closed</span>}
                <div
                  style={{
                    display: on ? 'grid' : 'none',
                    gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
                    flex: '1 1 270px',
                    gap: 10,
                    minWidth: 0,
                  }}
                >
                  {['start', 'end'].map((key, j) => (
                    <label key={key} style={{ margin: 0, minWidth: 0 }}>
                      {j ? 'End' : 'Start'}
                      <input
                        type="time"
                        name={key + i}
                        aria-label={name + ' ' + key}
                        disabled={!on}
                        required={on}
                        defaultValue={clock(range[j])}
                        style={{ minWidth: 0, width: '100%' }}
                      />
                    </label>
                  ))}
                </div>
                {on && (
                  <div className="periods">
                    {extra[i].map((pair, k) => (
                      <div key={k}>
                        {pair.map((time, j) => (
                          <label key={j}>
                            {j ? 'End' : 'Start'} {k + 2}
                            <input
                              required
                              type="time"
                              value={time}
                              onChange={(e) => {
                                const next = structuredClone(extra)
                                next[i][k][j] = e.target.value
                                periods(next)
                              }}
                            />
                          </label>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            const next = structuredClone(extra)
                            next[i].splice(k, 1)
                            periods(next)
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    {extra[i].length < 3 && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = structuredClone(extra)
                          next[i].push(['', ''])
                          periods(next)
                        }}
                      >
                        + Add working period
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <div className="gridbox">
          <label>
            Minutes
            <Choice name="duration" defaultValue={h.duration || 45}>
              {[30, 45, 50, 60, 90].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </Choice>
          </label>
          <label>
            Buffer minutes
            <input
              name="buffer"
              type="number"
              defaultValue={h.buffer ?? 15}
              min="0"
              max="120"
              required
            />
          </label>
        </div>
        <label>
          Date overrides · one per line
          <textarea
            name="overrides"
            defaultValue={h.overrides}
            placeholder={'2027-01-01 closed\n2027-01-02 10:00 13:00'}
          />
        </label>
      </Form>
      {p.times.length > 0 && (
        <Form
          label="Block slot"
          save={async (d) => {
            await api('/block', d)
            reload()
          }}
        >
          <label>
            Open slots · IST
            <Choice name="time">
              {p.times.map((t) => (
                <option key={t} value={t}>
                  {local(t, 'Asia/Kolkata')}
                </option>
              ))}
            </Choice>
          </label>
        </Form>
      )}
    </section>
  )
}
function Calendar({ days, month, setMonth, selectedDay, chooseDay }) {
  const first = Object.keys(days)[0]?.slice(0, 7),
    last = Object.keys(days).at(-1)?.slice(0, 7)
  const title = new Date(month + '-01T12:00:00Z').toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return (
    <div className="month-calendar">
      <div className="month-header">
        <button
          type="button"
          aria-label="Previous month"
          disabled={month <= first}
          onClick={() => setMonth(monthOffset(month, -1))}
        >
          ‹
        </button>
        <h3 aria-live="polite">{title}</h3>
        <button
          type="button"
          aria-label="Next month"
          disabled={month >= last}
          onClick={() => setMonth(monthOffset(month, 1))}
        >
          ›
        </button>
      </div>
      <div className="month-grid" role="group" aria-label="Open dates">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <small key={d} className="weekday">
            {d}
          </small>
        ))}
        {monthCells(month).map((day, i) =>
          day ? (
            <button
              type="button"
              key={day}
              disabled={!days[day]}
              aria-pressed={selectedDay === day}
              aria-label={new Date(day + 'T12:00:00Z').toLocaleDateString(
                'en-IN',
                {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'UTC',
                },
              )}
              onClick={() => chooseDay(day)}
            >
              {Number(day.slice(-2))}
            </button>
          ) : (
            <span key={'blank' + i} aria-hidden="true" />
          ),
        )}
      </div>
      <small className="month-caption">
        Highlighted dates have available sessions.
      </small>
    </div>
  )
}

export function Booking({ p, user }) {
  const [now, setNow] = useState(Date.now)
  const days = groupAvailable(p.times, now)
  const first = Object.keys(days)[0]
  const [selection, select] = useState(() => ({
    day: first,
    slot: days[first]?.[0],
  }))
  const [month, changeMonth] = useState(
    () => first?.slice(0, 7) || dateKey(now).slice(0, 7),
  )
  const [discuss, toggle] = useState(false)
  const [returning, known] = useState(null)
  const selectedDay = days[selection.day] ? selection.day : ''
  const slot =
    selectedDay && days[selectedDay].includes(selection.slot)
      ? selection.slot
      : ''
  const firstMonth = first?.slice(0, 7),
    lastMonth = Object.keys(days).at(-1)?.slice(0, 7)
  const currentMonth =
    firstMonth && month < firstMonth
      ? firstMonth
      : lastMonth && month > lastMonth
        ? lastMonth
        : month
  useEffect(() => {
    const notice = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(notice)
  }, [])
  useEffect(() => {
    if (user?.role === 'client')
      api('/desk')
        .then((rows) =>
          known(rows.some((row) => row.slug === p.slug && row.sessions.length)),
        )
        .catch(() => known(false))
  }, [user, p.slug])
  if (!first)
    return (
      <>
        <p>No available slots in the next six weeks.</p>
        {user?.role === 'client' ? (
          <Form
            label="Join waitlist"
            save={async (d) => {
              await api('/waitlist', { ...d, slug: p.slug })
              return 'Joined. Check your dashboard for openings.'
            }}
          >
            <label>
              <input type="checkbox" name="emailUpdates" /> Email me when a slot
              opens
            </label>
          </Form>
        ) : (
          <a href="/login">Client login for waitlist</a>
        )}
      </>
    )
  if (user?.role === 'client' && returning === null)
    return <Loading label="Checking booking details…" />
  const calendar = (
    <div className="booking-date-layout">
      <Calendar
        days={days}
        month={currentMonth}
        selectedDay={selectedDay}
        setMonth={(m) => {
          changeMonth(m)
          select({ day: '', slot: '' })
        }}
        chooseDay={(day) => select({ day, slot: days[day][0] })}
      />
      <div className="booking-times">
        <h3>Available times · {zone}</h3>
        {selectedDay ? (
          <>
            <div
              className="slot-grid"
              role="group"
              aria-label="Available times"
            >
              {days[selectedDay].map((t) => (
                <button
                  type="button"
                  key={t}
                  aria-pressed={slot === t}
                  onClick={() => select({ day: selectedDay, slot: t })}
                >
                  {timeLabel(t)}
                </button>
              ))}
            </div>
            {slot ? (
              <p className="selected-slot">
                <strong>{local(slot)}</strong>
                <br />
                {p.duration} min · ₹{p.fee} per session
              </p>
            ) : (
              <p role="status">Availability changed. Choose a new time.</p>
            )}
          </>
        ) : (
          <p>Choose a highlighted date to see available times.</p>
        )}
      </div>
    </div>
  )
  return (
    <div className="booking-flow">
      <h2>Book a consultation</h2>
      <p>
        {p.duration} minutes · Times shown in {zone}
      </p>
      {user?.role === 'client' ? (
        <Form
          label="Reserve & continue to payment"
          save={async (d) => {
            if (
              !slot ||
              slot <= Date.now() ||
              !p.times.some((t) => Number(t) === slot)
            ) {
              setNow(Date.now())
              throw Error(
                'This time is no longer available. Please choose another slot.',
              )
            }
            await api('/book', {
              ...d,
              fields: p.fields,
              slug: p.slug,
              time: String(slot),
            })
            location.assign('/dashboard#agenda-' + p.slug)
          }}
        >
          <label>
            Service
            <Choice required name="service">
              {p.services.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Choice>
          </label>
          {calendar}
          <input type="hidden" name="time" value={slot} />
          <label>
            <input type="checkbox" name="emailUpdates" /> Email me booking,
            payment and session updates
          </label>
          <p className="booking-notice">
            Your therapist shares a private video link in Appointments after
            confirmation. Reserve for up to {p.holdMinutes} minutes. Complete
            test checkout or redeem a credit to confirm.
          </p>
          {!returning && (
            <details open className="booking-intake">
              <summary>First visit intake · required for new clients</summary>
              <small>Use fictional details only. Booking as {user.name}.</small>
              <label>
                Age
                <input required name="age" type="number" min="18" max="120" />
              </label>
              <label>
                City (optional)
                <input maxLength={100} name="city" />
              </label>
              <label>
                Presenting concern
                <textarea
                  name="concern"
                  maxLength={1500}
                  required={!discuss}
                  disabled={discuss}
                  onInput={(e) =>
                    e.target.setCustomValidity(
                      e.target.value.trim()
                        ? ''
                        : 'Enter a concern or choose to discuss directly.',
                    )
                  }
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  name="discuss"
                  onChange={(e) => toggle(e.target.checked)}
                />{' '}
                I prefer to discuss this directly with my therapist
              </label>
              <label>
                History (optional)
                <textarea maxLength={1500} name="history" />
              </label>
              <Intake
                key={JSON.stringify(p.fields)}
                fields={p.fields || p.questions.map((label) => ({ label }))}
              />
              <label>
                <input required type="checkbox" name="consent" /> I consent to
                processing my information for scheduling and therapy services
                and sharing relevant details with my selected therapist under
                the Privacy Policy.
              </label>
              <a href="/#privacy" target="_blank" rel="noopener noreferrer">
                Privacy Policy (opens in a new tab)
              </a>
            </details>
          )}
        </Form>
      ) : (
        <>
          {calendar}
          <a className="portal-action" href={'/login?practice=' + p.slug}>
            Log in as a client to book
          </a>
        </>
      )}
    </div>
  )
}
