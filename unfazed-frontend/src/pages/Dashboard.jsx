import { Editor } from './Profile'

import { Desk } from './Desk'
import { Analytics } from './Plans'
export function Dashboard({ user }) {
  return user ? (
    <>
      <header className="welcome">
        <small>{user.profile ? 'YOUR PRACTICE' : 'CLIENT PORTAL'}</small>
        <h1>{user.name}</h1>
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
      {user.profile && <Editor user={user} />}
    </>
  ) : (
    <a href="/login">Log in to continue</a>
  )
}
