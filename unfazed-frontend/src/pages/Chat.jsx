import { useState, useEffect, useRef } from 'react'
import { api, base } from '../api'
import { local } from './utils'
import { Form } from './Form'
import { io } from 'socket.io-client'
export function Chat({ slug, client = '', expanded = false }) {
  const [typing, show] = useState(false),
    open = useRef(expanded),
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
            if (
              open.current &&
              rows.some(
                (m) =>
                  !m.readAt && m.from === (client ? 'client' : 'therapist'),
              )
            )
              api('/read', { slug, client }).catch((e) => fail(e.message))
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
  return (
    <details
      className="practice-chat"
      open={expanded || undefined}
      onToggle={(e) => {
        open.current = e.currentTarget.open
        if (open.current)
          api('/read', { slug, client }).catch((e) => fail(e.message))
      }}
    >
      <summary>Practice chat</summary>
      <div role="log">
        {messages.length
          ? messages.map((m) => (
              <p
                className={
                  'chat-message ' +
                  (m.from === (client ? 'therapist' : 'client')
                    ? 'chat-own'
                    : 'chat-other')
                }
                key={m._id}
              >
                <strong>{m.from}</strong> · {local(m.sent)}
                <br />
                {m.body} {m.readAt && <small>✓ Read</small>}
              </p>
            ))
          : 'No messages yet.'}
      </div>
      {typing && <small>Typing…</small>}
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
