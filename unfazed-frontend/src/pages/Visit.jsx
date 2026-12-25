import { useState, useEffect } from 'react'
import { Bell, CalendarPlus, Download } from 'lucide-react'
import { api } from '../api'
import { local, reload } from './utils'
import './visit.css'

function history(rows, therapist) {
  const lines = [
    [
      'Date (UTC)',
      therapist ? 'Client' : 'Practice',
      'Service',
      'Minutes',
      'Fee INR',
      'Status',
      'Payment',
    ],
  ]
  for (const p of rows)
    for (const s of p.sessions)
      lines.push([
        new Date(s.time).toISOString(),
        therapist ? s.name : p.owner,
        s.service,
        s.duration,
        s.fee,
        s.status,
        s.creditReturned
          ? 'Credit returned'
          : s.payment
            ? 'Paid (test)'
            : 'Unpaid',
      ])
  const csv = lines
    .map((row) =>
      row
        .map(
          (x) =>
            '"' +
            String(x ?? '')
              .replace(/^[\s=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }),
  )
  a.download = 'Unfazed-appointments.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export function Centre({ rows, user, view }) {
  const key = 'uf-seen-' + user.id
  const [seen, set] = useState(() => {
    try {
      return Number(localStorage.getItem(key)) || 0
    } catch {
      return 0
    }
  })
  const events = rows
    .flatMap((p) => p.events)
    .sort((a, b) => Date.parse(b.due) - Date.parse(a.due))
  const messages = rows.reduce((n, p) => n + (p.unread || 0), 0)
  const count = events.filter((e) => Date.parse(e.due) > seen).length + messages
  return (
    <div className="visit-bar">
      <details className="alerts">
        <summary>
          <Bell size={17} /> Notifications {count > 0 && <b>{count}</b>}
        </summary>
        <div className="inbox">
          {messages > 0 && <a href="#messages">{messages} unread messages</a>}
          {!messages && !events.length && <p>You’re all caught up.</p>}
          {events.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const n = Date.now()
                set(n)
                try {
                  localStorage.setItem(key, String(n))
                } catch {
                  /* session only */
                }
              }}
            >
              Mark alerts read
            </button>
          )}
          {events.map((e) => (
            <div key={e._id}>
              {Date.parse(e.due) > seen ? '● ' : ''}
              {e.title}
              <small>{local(e.due)}</small>
            </div>
          ))}
        </div>
      </details>
      {view === 'appointments' && rows.some((p) => p.sessions.length > 0) && (
        <button onClick={() => history(rows, user.profile)}>
          <Download size={16} /> Download history (CSV)
        </button>
      )}
    </div>
  )
}
function stamp(n) {
  return new Date(n).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
}
export function Visit({ s, p, therapist }) {
  const [now, set] = useState(Date.now)
  const [times, options] = useState(null)
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  const future = s.status === 'confirmed' && s.time > now
  useEffect(() => {
    if (!future) return
    const id = setInterval(() => set(Date.now()), 15000)
    return () => clearInterval(id)
  }, [future])
  async function change(action, time) {
    if (busy) return
    wait(true)
    fail('')
    try {
      const r = await api('/change-session', {
        action,
        time,
        id: s._id,
        original: s.time,
      })
      if (action === 'options') options(r.times)
      else reload()
    } catch (e) {
      fail(e.message)
    } finally {
      wait(false)
    }
  }
  if (!future)
    return (
      <>
        {s.creditReturned && (
          <p>
            One session credit returned. See Billing & receipts for
            availability.
          </p>
        )}
        {!therapist &&
          !p.closed &&
          ['completed', 'cancelled', 'no-show', 'expired'].includes(
            s.status,
          ) && <a href={'/' + p.slug}>Book again</a>}
      </>
    )
  const m = Math.ceil((s.time - now) / 60000)
  const dates = stamp(s.time) + '/' + stamp(s.time + s.duration * 60000)
  return (
    <div className="visit">
      <strong>
        Starts in {m >= 1440 ? Math.floor(m / 1440) + 'd ' : ''}
        {m >= 60 ? (Math.floor(m / 60) % 24) + 'h ' : ''}
        {m % 60}m
      </strong>
      <a
        href={
          'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Private%20appointment&dates=' +
          dates
        }
        target="_blank"
        rel="noreferrer"
      >
        <CalendarPlus size={16} /> Add to Google Calendar
      </a>
      {!therapist && (
        <details>
          <summary>Reschedule or cancel</summary>
          <p>
            Moving keeps your payment. Update any calendar entry manually and
            check here for a new meeting link.
          </p>
          <button disabled={busy} onClick={() => change('options')}>
            See available times
          </button>
          {times?.length === 0 && (
            <p>No matching times. Message your therapist for help.</p>
          )}
          {times?.length > 0 && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const t = Number(e.currentTarget.elements.slot.value)
                if (confirm('Move to ' + local(t) + '?')) change('move', t)
              }}
            >
              <label>
                New time · your time zone
                <select name="slot" required>
                  {times.map((t) => (
                    <option key={t} value={t}>
                      {local(t)}
                    </option>
                  ))}
                </select>
              </label>
              <button disabled={busy}>Confirm new time</button>
            </form>
          )}
          <p>
            Cancel before the start to return a paid session as one credit for
            the same practice and fee. Valid for at least {p.validDays} days. No
            cash refund.
          </p>
          <button
            className="cancel-visit"
            disabled={busy}
            onClick={() => {
              if (confirm('Cancel this appointment and release the time?'))
                change('cancel')
            }}
          >
            Cancel appointment
          </button>
          {error && <p role="alert">{error}</p>}
        </details>
      )}
    </div>
  )
}
