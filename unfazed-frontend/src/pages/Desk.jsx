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
export function Desk({ user }) {
  useEffect(() => {
    if (location.hash) {
      const observer = new MutationObserver(() => {
        const target = document.getElementById(location.hash.slice(1))
        if (target) {
          target.scrollIntoView()
          observer.disconnect()
        }
      })
      observer.observe(document.body, { subtree: true, childList: true })
      return () => observer.disconnect()
    }
  }, [])
  const [rows, set] = useState(),
    [err, fail] = useState('')
  useEffect(() => {
    const refresh = () =>
      api('/desk')
        .then((data) => {
          set(data)
          fail('')
        })
        .catch((e) => fail(e.message))
    refresh()
    const timer = setInterval(() => {
      if (!document.hidden) refresh()
    }, 20000)
    return () => clearInterval(timer)
  }, [])
  if (!rows) return err || 'Loading…'
  return (
    <>
      {err && (
        <p role="alert">{err} Showing the last available appointments.</p>
      )}
      {!rows.length && (
        <p>
          No appointments yet. <a href="/#search">Browse therapists</a>
        </p>
      )}
      {rows.map((p) => (
        <div key={p.slug}>
          <section>
            {!user.profile && (
              <nav>
                <a href={'#agenda-' + p.slug}>Appointments</a> ·{' '}
                <a href={'#billing-' + p.slug}>Billing & receipts</a>
              </nav>
            )}
            <h2>
              {user.profile ? 'Updates' : 'Therapist messages & updates'} ·{' '}
              {p.closed ? (
                'Closed practice'
              ) : user.profile && !user.profile.isProfileComplete ? (
                <a href="#profile">Complete your profile</a>
              ) : (
                <a href={'/' + p.slug}>{p.owner}</a>
              )}
            </h2>
            {p.events
              .slice()
              .reverse()
              .map((e) => (
                <p key={e._id}>
                  {local(e.due)} · {e.title}
                </p>
              ))}
            {!user.profile && !p.closed && p.sessions.length > 0 && (
              <Chat slug={p.slug} />
            )}
          </section>
          {user.profile && (
            <>
              <Hours p={p} />
              <Questions p={p} />
              <Clients p={p} />
            </>
          )}
          <section>
            <h2 id={'agenda-' + p.slug}>{p.owner} · Appointments</h2>
            {!p.sessions.length && 'No bookings yet.'}
            {(user.profile
              ? ['All']
              : [
                  'Upcoming appointments',
                  'Completed, cancelled & past appointments',
                ]
            ).map((group) => {
              const sessions = p.sessions.filter(
                (s) =>
                  group === 'All' ||
                  (group === 'Upcoming appointments') ===
                    (['reserved', 'confirmed'].includes(s.status) &&
                      s.time > Date.now()),
              )
              return (
                <div key={group}>
                  {group !== 'All' && (
                    <>
                      <h3>{group}</h3>
                      {!sessions.length && <p>No appointments here yet.</p>}
                    </>
                  )}
                  {sessions
                    .slice()
                    .sort((a, b) => a.time - b.time)
                    .map((s) => (
                      <article key={s._id}>
                        {s.sample && <strong>Sample appointment · </strong>}
                        {s.name} · {local(s.time)} · {s.service} ·{' '}
                        <strong>{s.status}</strong> · ₹{s.fee}
                        {s.status === 'reserved' && (
                          <p>Awaiting payment until {local(s.holdUntil)}</p>
                        )}
                        {s.payment ? (
                          p.demo ? (
                            ' · Simulated payment'
                          ) : (
                            ' · Test payment'
                          )
                        ) : !user.profile ? (
                          <Checkout s={s} p={p} />
                        ) : (
                          ' · Unpaid'
                        )}
                        {!['reserved', 'expired'].includes(s.status) && (
                          <Notes s={s} edit={!!user.profile} />
                        )}
                        {user.profile && s.status === 'confirmed' && (
                          <Form
                            label="Update session"
                            save={async (d) => {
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
                        )}
                      </article>
                    ))}
                </div>
              )
            })}
          </section>
          <section>
            <h2 id={user.profile ? 'billing' : 'billing-' + p.slug}>
              Billing, packages & receipts
            </h2>
            {!p.payments.length && 'No payments yet.'}
            {p.payments.map((x) => (
              <article key={x._id}>
                {x.simulation ? 'Simulation' : 'Test'} · {x.status} · ₹
                {x.amount / 100} · {x.units} sessions
                {x.paidAt && x.status === 'paid' && (
                  <p>
                    {x.left} credits left until {local(x.expiry)} ·{' '}
                    <a href={base + '/invoice/' + x._id}>Download invoice</a>
                  </p>
                )}
              </article>
            ))}
          </section>
        </div>
      ))}
    </>
  )
}
