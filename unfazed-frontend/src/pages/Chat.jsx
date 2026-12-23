import { useState, useEffect, useRef } from 'react'
import { api, base } from '../api'
import { local } from './utils'
import { Form } from './Form'
import { io } from 'socket.io-client'
export function Chat({ slug, client = '', expanded = false }) {
  const [typing, show] = useState(false),
    panel = useRef(null),
    last = useRef(0)
  const [messages, set] = useState([]),
    [error, fail] = useState('')
  useEffect(() => {
    let active = true
    const socket = io(
      import.meta.env.VITE_SOCKET_ORIGIN || new URL(base, location.href).origin,
      {
        auth: async (done) => {
          try {
            done(await api('/socket-ticket', {}))
          } catch {
            done({})
          }
        },
        withCredentials: true,
        transports: ['websocket'],
      },
    )
    let timer
    socket.on('typing', (d) => {
      if (d.slug === slug && (!client || d.client === client)) {
        show(true)
        clearTimeout(timer)
        timer = setTimeout(() => show(false), 2000)
      }
    })
    const refresh = () =>
      api('/chat?' + new URLSearchParams({ slug, client }))
        .then((rows) => {
          if (active) {
            set(rows)
            fail('')
          }
        })
        .catch((e) => fail(e.message))
    socket
      .on('connect', refresh)
      .on('messages', refresh)
      .on('connect_error', () =>
        fail('Realtime unavailable. Refresh for updates.'),
      )
    refresh()
    return () => {
      active = false
      clearTimeout(timer)
      socket.disconnect()
    }
  }, [slug, client])
  const sender = client ? 'therapist' : 'client'
  useEffect(() => {
    const element = panel.current
    const ids = messages.filter(m => m.from !== sender && !m.readAt).map(m => m._id)
    if (!ids.length) return
    let pending = false
    function markRead() {
      if (pending || !element.open || document.visibilityState !== 'visible') return
      pending = true
      api('/read', { slug, client, ids }).catch((e) => {
        pending = false
        fail(e.message)
      })
    }
    element.addEventListener('toggle', markRead)
    document.addEventListener('visibilitychange', markRead)
    markRead()
    return () => {
      element.removeEventListener('toggle', markRead)
      document.removeEventListener('visibilitychange', markRead)
    }
  }, [messages, sender, slug, client])
  return (
    <details
      ref={panel}
      className="practice-chat"
      open={expanded || undefined}
    >
      <summary>Practice chat</summary>
      <div role="log">
        {messages.length
          ? messages.map((m) => (
              <p
                className={
                  'chat-message ' +
                  (m.from === sender
                    ? 'chat-own'
                    : 'chat-other')
                }
                key={m._id}
              >
                <strong>{m.from}</strong> · {local(m.sent)}
                <br />
                {m.body} {m.from === sender && <small>{m.readAt ? '✓✓ Read' : '✓ Sent'}</small>}
              </p>
            ))
          : 'No messages yet.'}
      </div>
      {typing && <small role="status">Typing…</small>}
      {error}
      <Form
        label="Send"
        save={async (d, form) => {
          await api('/chat', { ...d, slug, client })
          form.reset()
          set(await api('/chat?' + new URLSearchParams({ slug, client })))
          return 'Sent'
        }}
      >
        <label>
          Message
          <input
            name="body"
            onChange={() => {
              if (Date.now() - last.current > 1000) {
                last.current = Date.now()
                api('/typing', { slug, client }).catch((e) => fail(e.message))
              }
            }}
            maxLength={1500}
            required
          />
        </label>
      </Form>
    </details>
  )
}
