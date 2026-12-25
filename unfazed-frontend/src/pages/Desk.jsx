import {Visit,Centre} from './Visit'
import { Reviews, SessionTools } from './SessionTools'
import Loading from '../Loading'
import { Payments } from './Earnings'
import { lazy, Suspense } from 'react'
import { Choice } from '../Choice'
import { useState, useEffect } from 'react'
import { api, base } from '../api'
import { local, reload } from './utils'
import { Form } from './Form'
import { Hours } from './Schedule'
import { Chat } from './Chat'
import { Notes } from './Notes'
import { Checkout } from './Checkout'
import { Questions, Clients } from './Clients'
import { upcoming } from './workspace'

const Earnings = lazy(() => import('./RevenueChart'))

function Overview({ rows, user }) {
  const appointments = rows.flatMap((p) => p.sessions.map((s) => ({ s, p })))
  const next = appointments
    .filter(({ s }) => upcoming(s))
    .sort((a, b) => a.s.time - b.s.time)
  const due = next.filter(({ s }) => s.status === 'reserved')
  const latest = rows
    .flatMap((p) => p.events.map((e) => ({ ...e, owner: p.owner })))
    .sort((a, b) => new Date(b.due) - new Date(a.due))
    .slice(0, 4)
  return (
    <>
      <div className="workspace-overview">
        <section className="next-session">
          <small>
            {user.profile ? 'NEXT SESSION' : 'UPCOMING APPOINTMENT'}
          </small>
          {next.length ? (
            <>
              <h2>{user.profile ? next[0].s.name : next[0].p.owner}</h2>
              <p>
                {local(next[0].s.time)} · {next[0].s.service}
              </p>
              <p>
                {next[0].s.status === 'reserved'
                  ? 'Payment pending'
                  : 'Confirmed'}
              </p>
              {next[0].s.meeting && <a className="portal-action" target="_blank" rel="noopener noreferrer" href={next[0].s.meeting}>Join session</a>}{' '}
              <a className="portal-action" href={'#agenda-' + next[0].p.slug}>
                View appointment
              </a>
            </>
          ) : (
            <>
              <h2>No upcoming appointments</h2>
              <p>
                {user.profile
                  ? 'New bookings will appear here.'
                  : 'Find a therapist when you are ready.'}
              </p>
              <a
                className="portal-action"
                href={user.profile ? '#hours' : '/search'}
              >
                {user.profile ? 'Manage availability' : 'Find a therapist'}
              </a>
            </>
          )}
        </section>
        <div className="workspace-stats">
          <a href="#appointments">
            <small>Upcoming</small>
            <strong>{next.length}</strong>
          </a>
          <a href={user.profile ? '#billing' : '#appointments'}>
            <small>Awaiting payment</small>
            <strong>{due.length}</strong>
          </a>
          <a href={user.profile ? '#clients' : '#billing'}>
            <small>{user.profile ? 'Clients' : 'Completed'}</small>
            <strong>
              {user.profile
                ? rows.reduce((n, p) => n + p.clients.length, 0)
                : appointments.filter(({ s }) => s.status === 'completed')
                    .length}
            </strong>
          </a>
        </div>
      </div>
      {user.profile && (
        <Suspense fallback={<Loading label="Loading revenue…"/>}>
          <Earnings summary={rows[0]?.summary} />
        </Suspense>
      )}
      {!user.profile && appointments.some(({s})=>s.status==='completed'&&!s.review?.rating) && (
        <section><h2>How was your session?</h2>
          <a href="#appointments">Open Appointments and select Past to leave feedback</a>
        </section>
      )}
      <section>
        <h2>Quick actions</h2>
        <div className="workspace-quick">
          {(user.profile
            ? [
                ['#clients', 'Client records'],
                ['#hours', 'Availability'],
                ['#messages', 'Messages'],
                ['#billing', 'Payments'],
              ]
            : [
                ['/search', 'Find a therapist'],
                ['#appointments', 'Appointments'],
                ['#messages', 'Messages'],
                ['#billing', 'Receipts'],
              ]
          ).map(([href, label]) => (
            <a key={href} href={href}>
              {label} <span aria-hidden="true">→</span>
            </a>
          ))}
        </div>
      </section>
      <section>
        <h2>Recent updates</h2>
        {latest.length ? (
          latest.map((e, i) => (
            <p className="workspace-update" key={e._id || i}>
              <strong>{e.title}</strong>
              {e.session && <a href="#appointments"> · View appointments</a>}
              <br />
              <small>
                {e.owner} · {local(e.due)}
              </small>
            </p>
          ))
        ) : (
          <p>No updates yet.</p>
        )}
      </section>
    </>
  )
}

function Messages({ p, user }) {
  const storageKey = 'thread:'+user.id+':'+p.slug
  const [selected, setSelected] = useState(()=>{try{return sessionStorage.getItem(storageKey)||''}catch{return ''}})
  const client = p.clients?.some((c) => c.client === selected)
    ? selected
    : p.clients?.[0]?.client
  return (
    <section className="conversation">
      <h2>{user.profile ? 'Client conversations' : p.owner}</h2>
      {user.profile ? (
        !client ? (
          <p>No client conversations yet.</p>
        ) : (
          <>
            <label>
              Choose a client
              <Choice
                value={client}
                onChange={(e) => {
                  setSelected(e.target.value)
                  try {sessionStorage.setItem(storageKey,e.target.value)} catch { /* private browsing */ }
                }}
              >
                {p.clients.map((c) => (
                  <option key={c.client} value={c.client}>
                    {c.name}{p.unreadByClient?.[c.client] ? " ("+p.unreadByClient[c.client]+" unread)" : ""}
                  </option>
                ))}
              </Choice>
            </label>
            <Chat key={client} slug={p.slug} client={client} expanded />
          </>
        )
      ) : !p.closed && p.sessions.length ? (
        <Chat slug={p.slug} expanded />
      ) : (
        <p>Chat is available after booking with an active practice.</p>
      )}
    </section>
  )
}

function Appointment({ s, p, user }) {
  const receipts = p.payments.filter(
    (x) => x.session === s._id && x.paidAt && x.status === 'paid',
  )
  return (
    <article className="session-card">
      <header className="session-heading">
        <div>
          <small>{s.sample ? 'Sample appointment' : s.service}</small>
          <h3>{user.profile ? s.name : p.owner}</h3>
          <p>
            {local(s.time)} · {s.duration} min
          </p>
        </div>
        <span className={'session-status status-' + s.status}>{s.status}</span>
      </header>
      <div className="session-meta">
        <strong>₹{s.fee}</strong>
        <span>
          {s.payment
            ? p.demo || receipts.some(x=>x.simulation)
              ? 'Simulated payment'
              : 'Test payment'
            : 'Unpaid'}
        </span>
      </div>
      {s.status === 'reserved' && (
        <p>Awaiting payment until {local(s.holdUntil)}</p>
      )}
      <Visit s={s} p={p} therapist={!!user.profile}/>
      <SessionTools s={s} therapist={!!user.profile}/>
      {!s.payment && !user.profile && <Checkout s={s} p={p} />}
      {s.payment && !user.profile && (
        <div className="session-links">
          {receipts.map((x) => (
            <a key={x._id} href={base + '/invoice/' + x._id}>
              Download invoice
            </a>
          ))}
          <a href={'#billing-' + p.slug}>Billing & receipts</a>
          <a href="#messages">Message therapist</a><a href="#overview">Back to dashboard</a>
        </div>
      )}
      {!['reserved', 'expired'].includes(s.status) && (
        <details className="session-details">
          <summary>Session notes{user.profile ? ' & history' : ''}</summary>
          <Notes s={s} edit={!!user.profile} />
        </details>
      )}
      {user.profile && s.status === 'confirmed' && (
        <details className="session-details">
          <summary>Update outcome</summary>
          <Form
            label="Update session"
            save={async (d) => {
              if(d.status==='cancelled'&&!confirm('Cancel this appointment? Any paid session will be returned as credit.'))return 'Kept appointment'
              await api('/outcome', { ...d, id: s._id })
              reload()
            }}
          >
            <label>
              Outcome
              <Choice name="status" required defaultValue="">
                <option value="">Choose outcome</option>
                <option>completed</option>
                <option>no-show</option>
                <option>cancelled</option>
              </Choice>
            </label>
          </Form>
        </details>
      )}
    </article>
  )
}

function Appointments({ p, user }) {
  const [past, setPast] = useState(
    () => !p.sessions.some((s) => upcoming(s)) && p.sessions.length > 0,
  )
  const active = p.sessions
    .filter((s) => upcoming(s))
    .sort((a, b) => a.time - b.time)
  const previous = p.sessions
    .filter((s) => !upcoming(s))
    .sort((a, b) => b.time - a.time)
  const rows = past ? previous : active
  return (
    <section>
      <h2 id={'agenda-' + p.slug}>{user.profile ? 'Appointments' : p.owner}</h2>
      <div
        className="workspace-switch"
        role="group"
        aria-label="Appointment history filter"
      >
        <button
          type="button"
          aria-pressed={!past}
          onClick={() => setPast(false)}
        >
          Upcoming ({active.length})
        </button>
        <button type="button" aria-pressed={past} onClick={() => setPast(true)}>
          Past ({previous.length})
        </button>
      </div>
      {rows.length ? (
        rows.map((s) => <Appointment key={s._id} s={s} p={p} user={user} />)
      ) : (
        <p>No {past ? 'past' : 'upcoming'} appointments.</p>
      )}
    </section>
  )
}

function Billing({ p, user }) {
  if (user.profile) return <Payments practice={p} />
  return (
    <section>
      <h2 id={user.profile ? 'billing' : 'billing-' + p.slug}>
        {user.profile ? 'Payments & receipts' : p.owner}
      </h2>
      {!p.payments.length && <p>No payments yet.</p>}
      {p.payments.map((x) => (
        <article className="session-card" key={x._id}>
          <header className="session-heading">
            <div>
              <small>
                {x.simulation ? 'Simulation' : 'Test'} · {x.units} sessions
              </small>
              <h3>₹{x.amount / 100}</h3>
            </div>
            <span className={'session-status status-' + x.status}>
              {x.status}
            </span>
          </header>
          {x.paidAt && x.status === 'paid' && (
            <p>
              {x.left} credits left until {local(x.expiry)} ·{' '}
              <a href={base + '/invoice/' + x._id}>Download invoice</a>
            </p>
          )}
        </article>
      ))}
    </section>
  )
}

export function Desk({ user, view }) {
  const [rows, set] = useState(),
    [err, fail] = useState('')
  useEffect(() => {
    let active = true
    const refresh = () =>
      api('/desk')
        .then((data) => {
          if (active) {
            set(data)
            fail('')
          }
        })
        .catch((e) => {
          if (active) fail(e.message)
        })
    refresh()
    const timer = setInterval(() => {
      if (!document.hidden) refresh()
    }, 20000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [])
  if (!rows)
    return (
      err ? <p role="alert">{err}</p> : <><Loading label="Loading your workspace…" /><div className="uf-skeleton" aria-hidden="true"/></>
    )
  return (
    <>
      <Centre rows={rows} user={user} view={view}/>
      {err && (
        <p role="alert">{err} Showing the last available appointments.</p>
      )}
      {view === 'overview' ? (
        <Overview rows={rows} user={user} />
      ) : !rows.length ? (
        <section>
          <h2>
            {view === 'appointments'
              ? 'No appointments yet'
              : 'Nothing to show yet'}
          </h2>
          <p>Your records will appear here when available.</p>
          {!user.profile && <a href="/search">Browse therapists</a>}
        </section>
      ) : (
        rows.map((p) => (
          <div key={p.slug}>
            {view === 'appointments' && <Appointments p={p} user={user} />}
            {view === 'reviews' && user.profile && <Reviews sessions={p.sessions}/>}
            {view === 'messages' && <Messages p={p} user={user} />}
            {view === 'billing' && <Billing p={p} user={user} />}
            {view === 'hours' && user.profile && (
              <>
                <Hours p={p} />
                <Questions p={p} />
              </>
            )}
            {view === 'clients' && user.profile && <Clients p={p} />}
          </div>
        ))
      )}
    </>
  )
}
