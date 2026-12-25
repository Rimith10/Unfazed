import { lazy, Suspense, useState, useEffect } from 'react'
import { Leaf } from 'lucide-react'
import { Badge } from './components/Beta'
import { api } from './api'
import { path } from './pages/utils'
import { Auth } from './pages/Auth'
import { Directory } from './pages/Directory'
import { Plans } from './pages/Plans'
import Loading from './Loading'
const Dashboard = lazy(() => import('./pages/Dashboard').then(m => ({default:m.Dashboard})))
import './portal.css'
export default function Portal({ beta }) {
  const [user, set] = useState(),
    [error, fail] = useState('')
  useEffect(() => {
    api('/auth/me')
      .then((r) => set(r.therapist))
      .catch((e) => {
        if (e.cause?.response?.status !== 401) fail(e.message)
        set(null)
      })
  }, [])
  return (
    <main className="portal">
      <nav className="portal-top" aria-label="Main navigation">
        <a href="/" className="portal-brand">
          <Leaf size={26} aria-hidden="true" /> Unfazed {beta && <Badge />}
        </a>
        <a href="/search">Find a Therapist</a>
        {user ? (
          <>
            <a href="/dashboard">Dashboard</a>
            <button
              onClick={async () => {
                try {
                  await api('/auth/logout', {})
                  location.assign('/')
                } catch (e) {
                  fail(e.message)
                }
              }}
            >
              Log out
            </button>
          </>
        ) : (
          <a href="/login">Log in</a>
        )}
      </nav>
      {error && (
        <p role="alert">
          {error} <button onClick={() => location.reload()}>Retry</button>
        </p>
      )}
      {!beta && <small>Student project · Use your email for verification and fictional practice details only</small>}
      {['login', 'signup', 'register', 'verify'].includes(path) ? (
        beta ? (
          <section>
            <h1>Explore the beta</h1>
            <p>
              Use Explore as a Therapist or Explore as a Client above. Each
              opens your own fictional workspace. Switch roles to explore both
              sides of an appointment.
            </p>
            <p>
              No email, password or verification code is needed. Use Exit demo
              to start fresh. Your workspace lasts up to 12 hours in this
              browser.
            </p>
          </section>
        ) : (
          <Auth />
        )
      ) : path === 'dashboard' ? (
        <Suspense fallback={<Loading label="Loading your workspace…" />}>
          {user === undefined ? <Loading label="Checking your account…" /> : <Dashboard beta={beta} user={user} />}
        </Suspense>
      ) : path === 'pricing' ? (
        user === undefined ? <Loading /> : <Plans user={user} />
      ) : (
        <Directory user={user} />
      )}
    </main>
  )
}
