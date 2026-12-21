import { Choice } from '../Choice'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { local, clock, reload } from './utils'
import { Form } from './Form'
export function Hours({ p }) {
  const h = p.hours || {}
  return (
    <section>
      <h2 id="hours">Weekly hours · India time</h2>
      <Form
        label="Save hours & reset individual blocks"
        save={async (d) => {
          await api('/hours', d)
          reload()
        }}
      >
        <label>
          Weekdays · Monday 1 to Sunday 7 (comma separated)
          <input required name="days" defaultValue={h.days || '1,2,3,4,5'} />
        </label>
        <div className="gridbox">
          {['start', 'end'].map((k) => (
            <label key={k}>
              {k}
              <input
                required
                type="time"
                name={k}
                defaultValue={clock(h[k] ?? (k === 'start' ? 600 : 1020))}
              />
            </label>
          ))}
          <label>
            Minutes
            <Choice name="duration" defaultValue={h.duration || 45}>
              {[30, 45, 60, 90].map((n) => (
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
                  {local(t)}
                </option>
              ))}
            </Choice>
          </label>
        </Form>
      )}
    </section>
  )
}
export function Booking({ p, user }) {
  const days = Object.groupBy(p.times, (t) =>
    new Date(t).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
    }),
  )
  const [slot, selectSlot] = useState(p.times[0])
  const selectedDay = Object.keys(days).find((d) => days[d].includes(slot))
  const day = selectedDay || Object.keys(days)[0]
  const [discuss, toggle] = useState(false)
  const [returning, known] = useState(false)
  useEffect(() => {
    if (user?.role === 'client')
      api('/desk')
        .then((rows) =>
          known(rows.some((row) => row.slug === p.slug && row.sessions.length)),
        )
        .catch(() => known(false))
  }, [user, p.slug])
  if (!day)
    return (
      <>
        <p>No available slots in the next six weeks.</p>
        {user?.role === 'client' ? (
          <Form
            label="Join waitlist"
            save={async () => {
              await api('/waitlist', { slug: p.slug })
              return 'Joined. Check your dashboard for openings.'
            }}
          />
        ) : (
          <a href="/login">Client login for waitlist</a>
        )}
      </>
    )
  return (
    <>
      <h2>{p.duration} minutes · IST</h2>
      <div className="calendar" role="group" aria-label="Open dates">
        {Object.keys(days).map((d) => (
          <button
            key={d}
            aria-pressed={day === d}
            onClick={() => selectSlot(days[d][0])}
          >
            {d}
          </button>
        ))}
      </div>
      {user?.role === 'client' ? (
        <Form
          label="Reserve & continue to payment"
          save={async (d) => {
            await api('/book', { ...d, slug: p.slug })
            location.assign('/dashboard#agenda-' + p.slug)
          }}
        >
          <p>
            Reserve for up to {p.holdMinutes} minutes. Complete test checkout or
            redeem a credit to confirm.
          </p>
          <label>
            Time
            <Choice
              required
              key={day}
              name="time"
              value={selectedDay ? slot : ''}
              onChange={(e) => selectSlot(Number(e.target.value))}
            >
              {!selectedDay && (
                <option value="">Availability changed. Choose a time.</option>
              )}
              {days[day].map((t) => (
                <option key={t} value={t}>
                  {local(t)}
                </option>
              ))}
            </Choice>
          </label>
          {!returning && (
            <details open>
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
              {p.questions.map((q, i) => (
                <label key={i}>
                  {q} (optional)
                  <input name={'answer' + i} maxLength={500} />
                </label>
              ))}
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
          <label>
            Service
            <Choice required name="service">
              {p.services.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Choice>
          </label>
        </Form>
      ) : (
        <>
          <p>{days[day].map(local).join(' · ')}</p>
          <a href={'/login?practice=' + p.slug}>Log in as a client to book</a>
        </>
      )}
    </>
  )
}
