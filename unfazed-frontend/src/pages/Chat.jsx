import { useState, useEffect, useRef } from 'react'
import { api, base } from '../api'
import { Fragment } from 'react'
import Loading from '../Loading'
import { Form } from './Form'
import { io } from 'socket.io-client'
export function Chat({ slug, client = '', expanded = false }) {
  const log=useRef(null)
  const follow=useRef(true)
  const [loaded,ready]=useState(false)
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
    let sequence=0
    const refresh = () => {
      const request=++sequence
      return api('/chat?' + new URLSearchParams({ slug, client }))
        .then((rows) => {
          if (active && request===sequence) {
            ready(true)
            set(rows)
            fail('')
          }
        })
        .catch((e) => {if(active && request===sequence) fail(e.message)})
    }
    const poll=setInterval(()=>{if(!document.hidden && !socket.connected) refresh()},10000)
    socket
      .on('connect', refresh)
      .on('messages', refresh)
      .on('connect_error', () =>
        fail('Reconnecting…'),
      )
    refresh()
    return () => {
      active = false
      clearInterval(poll)
      clearTimeout(timer)
      socket.disconnect()
    }
  }, [slug, client])
  useEffect(()=>{
    if (follow.current && log.current) log.current.scrollTop=log.current.scrollHeight
  },[messages])
  const day=t=>new Date(t).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})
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
      onToggle={e=>{if(e.currentTarget.open && log.current) log.current.scrollTop=log.current.scrollHeight}}
      className="practice-chat"
      open={expanded || undefined}
    >
      <summary>Practice chat</summary>
      <div role="log" ref={log} onScroll={e=>{
        const el=e.currentTarget
        follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<50
      }}>
        {!loaded && !error && <Loading label="Loading messages…"/>}
        {loaded && !messages.length && <small>No messages yet.</small>}
        {messages.map((m,i)=><Fragment key={m._id}>
          {(!i || day(messages[i-1].sent)!==day(m.sent)) && <small className="chat-day">{day(m.sent)}</small>}
          <div className={'bubble '+(m.from===sender?'outgoing':'incoming')}>
            <span className="sr-only">{m.from===sender?'You':m.from}</span>
            <span dir="auto">{m.body}</span>
            <small>{new Date(m.sent).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'})}
              {m.from===sender && (m.readAt?' · ✓✓ Read':' · ✓ Sent')}</small>
          </div>
        </Fragment>)}
      </div>
      {typing && <small role="status">Typing…</small>}
      {error && <small>{error} <button onClick={()=>location.reload()}>Reconnect</button></small>}
      <Form
        label="Send"
        save={async (d, form) => {
          await api('/chat', { ...d, slug, client })
          follow.current=true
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
