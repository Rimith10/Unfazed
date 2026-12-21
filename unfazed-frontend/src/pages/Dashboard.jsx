import { Form } from './Form'
import { api } from '../api'
import { Editor } from './Profile'

import { Desk } from './Desk'
import { Analytics } from './Plans'
export function Dashboard({ user, beta }) {
  return user ? (
    <>
      <header className="welcome">
        <small>{user.profile ? 'YOUR PRACTICE' : 'CLIENT PORTAL'}</small>
        <h1>
          {!user.profile && 'Welcome, '}
          {user.name}
        </h1>
        {!user.profile && (
          <nav>
            <a href="/search">Find a Therapist</a>
            <a href="#account">Profile & account</a>
          </nav>
        )}
        {user.profile && (
          <nav>
            <a href="#profile">Profile</a>
            <a href="#hours">Availability</a>
            <a href="#clients">Clients</a>
            <a href={'#agenda-' + user.slug}>Sessions & notes</a>
            <a href="#billing">Billing</a>
          </nav>
        )}
      </header>
      {user.profile && <Analytics />}
      <Desk user={user} />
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
        {user.canDelete && (
          <details>
            <summary>Delete test account</summary>
            <p>
              Permanent for this session. Upcoming appointments and holds will
              be cancelled. Your profile, intake and conversations will be
              removed. Anonymized session and payment records remain until
              shutdown.
            </p>
            <Form
              label="Permanently delete my account"
              save={async (data) => {
                await api('/auth/delete', data)
                location.replace('/')
              }}
            >
              <label>
                Current password
                <input
                  type="password"
                  name="password"
                  required
                  autoComplete="current-password"
                />
              </label>
              <label>
                <input type="checkbox" name="confirm" required /> I understand
                and want to delete my test account.
              </label>
            </Form>
          </details>
        )}
      </section>
      {user.profile && <Editor user={user} />}
    </>
  ) : (
    <a href="/login">Log in to continue</a>
  )
}
