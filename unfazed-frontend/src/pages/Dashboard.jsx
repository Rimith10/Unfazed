import { Settings as AccountSettings } from './Settings'
import { Password } from './Password'
import { useEffect, useState } from 'react'
import {
  LayoutDashboard,
  CalendarDays,
  MessageCircle,
  Receipt,
  Users,
  Clock,
  UserRound,
  Settings, Star,
  Search,
} from 'lucide-react'
import { Form } from './Form'
import { api } from '../api'
import { Editor } from './Profile'
import { Desk } from './Desk'
import { Analytics } from './Plans'
import { workspaceView } from './workspace'

function Account({ user, beta }) {
  return (
    <section id="account">
      <h2>Profile & account settings</h2>
      <p>
        {user.name} · {user.role}
      </p>
      {beta ? (
        <p>
          Sample accounts are protected. Exit demo to clear access on this
          device.
        </p>
      ) : (
        <p>{user.email}</p>
      )}
      {!beta && <AccountSettings user={user}/> }
      {user.canDelete && (
        <details>
          <summary>Delete account</summary>
          <p>
            This is permanent. Upcoming appointments and holds will be
            cancelled. Your profile, intake and conversations will be removed.
            Session and payment records remain without your profile details.
          </p>
          <Form
            label="Permanently delete my account"
            save={async (data) => {
              if(!confirm('Permanently delete your account? This cannot be undone.'))return 'Account kept'
              await api('/auth/delete', data)
              location.replace('/')
            }}
          >
            <Password label="Current password" name="password"
                required
                autoComplete="current-password" />
            <label>
              <input type="checkbox" name="confirm" required /> I understand and
              want to delete my account.
            </label>
          </Form>
        </details>
      )}
    </section>
  )
}

function Workspace({ user, beta }) {
  const therapist = !!user.profile
  const [hash, setHash] = useState(location.hash)
  const view = workspaceView(hash, therapist)
  useEffect(() => {
    const update = () => {
      setHash(location.hash)
      requestAnimationFrame(() =>
        document
          .getElementById('workspace-start')
          ?.scrollIntoView({ block: 'start' }),
      )
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  const links = [
    ['overview', 'Overview', LayoutDashboard],
    ['appointments', 'Appointments', CalendarDays],
    ...(therapist
      ? [
          ['clients', 'Clients', Users],
          ['hours', 'Availability', Clock],
          ['reviews','Reviews',Star],
        ]
      : []),
    ['messages', 'Messages', MessageCircle],
    ['billing', therapist ? 'Payments' : 'Billing & receipts', Receipt],
    ...(therapist ? [['profile', 'Practice profile', UserRound]] : []),
    ['account', 'Account', Settings],
  ]
  const title = links.find(([key]) => key === view)?.[1] || 'Overview'
  return (
    <div className="workspace" id="workspace-start">
      <aside className="workspace-sidebar">
        <div className="workspace-identity">
          <span className="workspace-avatar" aria-hidden="true">
            {user.name
              .split(/\s+/)
              .filter(Boolean)
              .map((x) => x[0])
              .slice(0, 2)
              .join('')}
          </span>
          <div>
            <strong>{user.name}</strong>
            <small>
              {therapist ? 'Therapist workspace' : 'Client workspace'}
            </small>
          </div>
        </div>
        <nav
          aria-label={therapist ? 'Therapist workspace' : 'Client workspace'}
          className="workspace-nav"
        >
          {links.map(([key, label, Icon]) => (
            <a
              key={key}
              href={
                key === 'clients' &&
                new URLSearchParams(location.search).has('client')
                  ? '/dashboard#clients'
                  : '#' + key
              }
              aria-current={view === key ? 'page' : undefined}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </a>
          ))}
          {!therapist && (
            <a href="/search">
              <Search size={18} aria-hidden="true" />
              <span>Find a therapist</span>
            </a>
          )}
        </nav>
      </aside>
      <div className="workspace-content" id="workspace-content">
        <header className="workspace-heading">
          <div>
            <h1>
              {view === 'overview'
                ? therapist
                  ? 'Your practice'
                  : 'Welcome, ' + user.name
                : title}
            </h1>
            {view === 'overview' && (
              <p>
                {therapist
                  ? 'Manage your sessions and client care.'
                  : 'Your appointments and support, in one place.'}
              </p>
            )}
          </div>
          {!therapist && (
            <a className="portal-action" href="/search">
              Find a therapist
            </a>
          )}
        </header>
        {view === 'account' ? (
          <Account user={user} beta={beta} />
        ) : view === 'profile' ? (
          <Editor user={user} />
        ) : (
          <>
            {therapist && !user.profile.isProfileComplete && (
              <section className="workspace-notice">
                <h2>Complete your practice profile</h2>
                <p>Publish your profile before accepting bookings.</p>
                <a href="#profile">Edit practice profile</a>
              </section>
            )}
            <Desk user={user} view={view} />
            {therapist && view === 'overview' && <Analytics />}
          </>
        )}
      </div>
    </div>
  )
}

export function Dashboard({ user, beta }) {
  return user ? (
    <Workspace user={user} beta={beta} />
  ) : (
    <a href="/login">Log in to continue</a>
  )
}
