import { Choice } from '../Choice'
import { useRef, useState } from 'react'
import { MessageSquarePlus, X, Leaf, CheckCircle2 } from 'lucide-react'
import { api } from '../api'
import '../beta.css'

export function Invite() {
  const [error, fail] = useState(''),
    [busy, set] = useState(false)
  return (
    <main className="portal">
      <a href="/">
        🌿 Unfazed <Badge />
      </a>
      <section style={{ maxWidth: 490, margin: '7vh auto' }}>
        <h1>Welcome to Serenity</h1>
        <p>
          This private student beta uses fictional therapists, demonstration
          data and simulated payments. Leave out sensitive personal, medical and
          financial information.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const code = e.currentTarget.elements.code.value
            set(true)
            try {
              await api('/invite', { code })
              location.replace('/')
            } catch (err) {
              fail(err.message)
              set(false)
            }
          }}
        >
          <label>
            Your private invitation
            <input
              type="password"
              autoComplete="off"
              name="code"
              required
              maxLength={100}
            />
          </label>
          <p role="alert">{error}</p>
          <button disabled={busy}>
            {busy ? 'Checking…' : 'Explore Unfazed'}
          </button>
        </form>
      </section>
    </main>
  )
}
export function Badge() {
  return <span className="beta-tag">BETA</span>
}

export function BetaIntro({ compact = false }) {
  const [busy, setBusy] = useState(''),
    [error, fail] = useState('')
  async function enter(role) {
    if (busy) return
    setBusy(role)
    fail('')
    try {
      await api('/demo', { role })
      const redirect = new URLSearchParams(location.search).get('practice')
      location.assign(
        role === 'client' && redirect && /^[a-z0-9-]+$/.test(redirect)
          ? '/' + redirect
          : role === 'client'
            ? '/search'
            : '/dashboard',
      )
    } catch (e) {
      fail(e.message)
      setBusy('')
    }
  }
  return (
    <aside className="beta-intro" aria-label="Explore Unfazed Beta">
      <div>
        <strong>
          <Leaf size={17} /> Explore Unfazed Beta
        </strong>
        <p>
          Fictional therapists, simulated payments and demonstration data only.
          Please don’t enter sensitive personal, medical or financial
          information.
        </p>
        {!compact && (
          <small>
            Clients find a therapist and book a session. Therapists manage
            appointments and messages as Dr. Mira Sen. Open her practice for
            sample chat or another listing for first-visit intake.
          </small>
        )}
      </div>
      {!compact && (
        <div className="beta-actions">
          {['therapist', 'client'].map((role) => (
            <button key={role} disabled={!!busy} onClick={() => enter(role)}>
              {busy === role
                ? 'Opening…'
                : role === 'therapist'
                  ? 'Explore as a Therapist'
                  : 'Explore as a Client'}
            </button>
          ))}
          <button
            disabled={!!busy}
            onClick={async () => {
              try {
                await api('/leave', {})
                location.replace('/')
              } catch (e) {
                fail(e.message)
              }
            }}
          >
            Exit demo
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </aside>
  )
}

export function Feedback() {
  const dialog = useRef(null),
    form = useRef(null)
  const [busy, setBusy] = useState(false),
    [error, fail] = useState(''),
    [sent, finish] = useState(false)
  const path = [
    '/',
    '/login',
    '/dashboard',
    '/pricing',
    '/register',
    '/signup',
    '/verify',
    '/search',
  ].includes(location.pathname)
    ? location.pathname
    : '/profile'
  const page = location.origin + path
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const data = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    fail('')
    try {
      await api('/feedback', { ...data, rating: Number(data.rating), page })
      form.current.reset()
      finish(true)
    } catch (err) {
      fail(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <button
        className="feedback-trigger"
        aria-haspopup="dialog"
        onClick={() => {
          finish(false)
          fail('')
          dialog.current.showModal()
        }}
      >
        <MessageSquarePlus size={17} />
        Give Feedback
      </button>
      <dialog
        className="feedback"
        ref={dialog}
        aria-labelledby="feedback-title"
      >
        <header>
          <Badge />
          <button
            type="button"
            aria-label="Close feedback"
            onClick={() => dialog.current.close()}
          >
            <X size={21} />
          </button>
        </header>
        <h2 id="feedback-title">
          {sent ? 'Thank you for helping.' : 'How was your visit?'}
        </h2>
        {sent ? (
          <div role="status">
            <CheckCircle2 size={30} />
            <p>Your feedback has been saved for the project owner.</p>
            <button
              className="send-feedback"
              onClick={() => dialog.current.close()}
            >
              Done
            </button>
          </div>
        ) : (
          <form ref={form} onSubmit={submit}>
            <p>
              Please use a nickname and leave out sensitive personal, financial
              or medical details.
            </p>
            <label>
              Name (optional)
              <input
                name="name"
                autoComplete="off"
                placeholder="Nickname"
                maxLength={60}
              />
            </label>
            <fieldset>
              <legend>Rate your experience</legend>
              <div className="feedback-rating">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n}>
                    <input type="radio" name="rating" value={n} required />
                    <span>{n}</span>
                  </label>
                ))}
              </div>
              <small>1 · Poor &nbsp; — &nbsp; 5 · Excellent</small>
            </fieldset>
            <label>
              Feedback type
              <Choice name="category" required defaultValue="">
                <option value="">Choose a category</option>
                <option>Bug report</option>
                <option>Feature suggestion</option>
                <option>Design feedback</option>
              </Choice>
            </label>
            <label>
              Description
              <textarea
                name="description"
                placeholder="What happened, or what would you change?"
                rows={3}
                minLength={5}
                maxLength={2000}
                required
              />
            </label>
            <small>Page included · {page}</small>
            {error && <p role="alert">{error}</p>}
            <button className="send-feedback" disabled={busy}>
              {busy ? 'Sending…' : 'Send feedback'}
            </button>
          </form>
        )}
      </dialog>
    </>
  )
}
