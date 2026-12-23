import { Choice } from '../Choice'
import { useState, useEffect } from 'react'
import { api } from '../api'
import { Form } from './Form'
export function Plans({ user }) {
  const [plans, set] = useState([]),
    [error, fail] = useState('')
  const [confirming, confirm] = useState(false)
  const current = user?.profile?.plan || 'Starter'
  useEffect(() => {
    api('/plans')
      .then(set)
      .catch((e) => fail(e.message))
  }, [])
  return (
    <section>
      <h1>Practice plans</h1>
      {error}
      <div className="gridbox">
        {plans.map((p) => (
          <article key={p.name}>
            <h2>{p.name}</h2>
            {user?.profile && p.name === current && <strong>Current plan · </strong>}
            <strong>₹{p.monthly} / month</strong>
            <p>{p.clients} active clients</p>
            {p.templates && <p>SOAP & DAP templates</p>}
            {p.analytics && <p>Practice analytics</p>}
            {user?.academicUpgrade && p.name === 'Practice' && (
              <>
                <p>Student simulation · ₹0 charged. No recurring payments.</p>
                {current === 'Practice' ? (
                  <a href="/dashboard">View practice analytics</a>
                ) : current === 'Starter' && (
                  confirming ? (
                    <Form
                      label="Confirm upgrade · ₹0"
                      save={async () => {
                        await api('/plan', { plan: p.name, confirmSimulation: true })
                        location.assign('/dashboard')
                      }}
                    >
                      <p>Activate Practice on this account? Your existing clients and appointments stay unchanged.</p>
                      <button type="button" onClick={() => confirm(false)}>Cancel</button>
                    </Form>
                  ) : (
                    <button type="button" onClick={() => confirm(true)}>Upgrade to Practice</button>
                  )
                )}
              </>
            )}
          </article>
        ))}
      </div>
      {user?.profile && user.demo && plans.length > 0 && (
        <Form
          label="Switch demo plan"
          save={async (d) => {
            await api('/plan', d)
            location.assign('/dashboard')
          }}
        >
          <label>
            Simulated subscription
            <Choice name="plan" defaultValue={user.profile.plan}>
              {plans.map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
            </Choice>
          </label>
        </Form>
      )}
    </section>
  )
}
export function Analytics() {
  const [data, set] = useState(),
    [message, fail] = useState('')
  useEffect(() => {
    api('/analytics')
      .then(set)
      .catch((e) => fail(e.message))
  }, [])
  return (
    <section>
      <h2>Practice analytics</h2>
      {data ? (
        <>
          <p>
            {data.active} active clients · No-shows{' '}
            {data.noShow === null
              ? 'Awaiting outcomes'
              : data.noShow.toFixed(1) + '%'}
          </p>
          <h2>Monthly revenue · {data.demo ? 'simulation' : 'test'}</h2>
          {data.revenue.length
            ? data.revenue.map((r) => (
                <p key={r._id}>
                  {r._id}{' '}
                  <meter
                    aria-label={'Revenue for ' + r._id}
                    value={r.total}
                    max={Math.max(...data.revenue.map((x) => x.total))}
                  />{' '}
                  ₹{r.total}
                </p>
              ))
            : 'No payments yet.'}
        </>
      ) : (
        message
      )}{' '}
      <a href="/pricing">Compare plans</a>
    </section>
  )
}

