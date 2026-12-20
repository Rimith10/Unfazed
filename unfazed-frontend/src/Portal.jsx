import { useState, useEffect } from 'react'
import { api } from './api'
import { path } from './pages/utils'
import { Auth } from './pages/Auth'
import { Directory } from './pages/Directory'
import { Plans } from './pages/Plans'
import { Dashboard } from './pages/Dashboard'
import './portal.css'
export default function Portal() {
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
      <nav>
        <a href="/">🌿 Unfazed</a>
        <a href="/#search">Find a Therapist</a>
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
      <small>Student demo · Use fictional details only</small>
      {['login', 'signup', 'register', 'verify'].includes(path) ? (
        <Auth />
      ) : user === undefined ? (
        'Loading…'
      ) : path === 'pricing' ? (
        <Plans user={user} />
      ) : path === 'dashboard' ? (
        <Dashboard user={user} />
      ) : (
        <Directory user={user} />
      )}
    </main>
  )
}
