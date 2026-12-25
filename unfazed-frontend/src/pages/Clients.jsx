import { Intake } from './Intake'
import { Choice } from '../Choice'
import { useState } from 'react'
import { api, base } from '../api'
import { local, reload } from './utils'
import { Form } from './Form'
import { Chat } from './Chat'
import { Notes } from './Notes'
export function Questions({ p }) {
  const [items, set] = useState(p.fields || p.questions.map(label => ({label,type:'short',required:false,options:[]})))
  const update = (i, changes) => set(items.map((x,j) => i === j ? {...x,...changes} : x))
  function move(from, to) {
    const copy = [...items]
    copy.splice(to, 0, ...copy.splice(from, 1))
    set(copy)
  }
  return (
    <section>
      <details>
        <summary>Custom intake questions</summary>
        <p>First visits only. Drag questions or use the arrows to reorder.</p>
        <Form
          label="Publish questions"
          save={async () => {
            await api('/questions', { questions: items })
            return 'Updated'
          }}
        >
          {items.map((q, i) => (
            <div
              key={i}
              draggable
              onDragStart={(e) =>
                e.dataTransfer.setData('text/plain', String(i))
              }
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const n = Number(e.dataTransfer.getData('text/plain'))
                if (items[n] !== undefined) move(n, i)
              }}
            >
              <label>
                Question {i + 1}
                <input
                  value={q.label}
                  required
                  maxLength={120}
                  onChange={(e) =>
                    update(i,{ label:e.target.value })
                  }
                />
              </label>
              <label>Answer format
                <Choice value={q.type} onChange={e=>update(i,{type:e.target.value,options:[]})}>
                  <option value="short">Short answer</option><option value="long">Paragraph</option>
                  <option value="radio">Multiple choice (pick one)</option>
                  <option value="dropdown">Dropdown</option><option value="checkbox">Checkbox</option>
                </Choice>
              </label>
              {['radio','dropdown'].includes(q.type) && <label>Options (2–8, one per line)
                <textarea required value={q.options.join('\n')} onChange={e=>update(i,{options:e.target.value.split('\n')})}/>
              </label>}
              <label><input type="checkbox" checked={q.required} onChange={e=>update(i,{required:e.target.checked})}/> Required</label>
              <button
                type="button"
                aria-label="Move up"
                disabled={!i}
                onClick={() => move(i, i - 1)}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label="Move down"
                disabled={i === items.length - 1}
                onClick={() => move(i, i + 1)}
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => set(items.filter((_, j) => j !== i))}
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            disabled={items.length >= 8}
            onClick={() => set([...items, {label:'',type:'short',required:false,options:[]}])}
          >
            Add question
          </button>
        </Form>
        {!!items.length && <details><summary>Preview client form</summary>
          <Intake fields={items} prefix="preview"/>
        </details>}
      </details>
    </section>
  )
}
export function Clients({ p }) {
  const selected = new URLSearchParams(location.search).get('client')
  const [query, set] = useState(''),
    [order, sort] = useState('name')
  const rows = p.clients
    .filter((c) => !selected || selected === c.client)
    .map((c) => {
      const history = p.sessions
        .filter((s) => s.client === c.client)
        .sort((a, b) => b.time - a.time)
      return {
        ...c,
        historyRows: history,
        last: history.find((s) => s.time <= Date.now())?.time || 0,
      }
    })
    .filter((c) =>
      [c.name, c.tags, c.status, c.last ? local(c.last) : '']
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      order === 'last' ? b.last - a.last : a[order].localeCompare(b[order]),
    )
  return (
    <section>
      <h2 id="clients">{selected ? 'Client record' : 'Clients'}</h2>
      {selected && <a href="/dashboard#clients">All clients</a>}
      <label>
        Filter by name, date, status or tags
        <input
          type="search"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <label>
        Sort by
        <Choice onChange={(e) => sort(e.target.value)}>
          {['name', 'last', 'status', 'tags'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </Choice>
      </label>
      {!rows.length ? (
        'No matching clients'
      ) : (
        <div className="clients-table">
          <table style={{ width: '100%', textAlign: 'left' }}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Last session</th>
                <th>Status</th>
                <th>Tags</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.client}>
                  <td>
                    <a
                      href={
                        '/dashboard?client=' +
                        encodeURIComponent(c.client) +
                        '#c' +
                        encodeURIComponent(c.client)
                      }
                    >
                      {c.name}
                    </a>
                  </td>
                  <td>{c.last ? local(c.last) : '—'}</td>
                  <td>{c.status}</td>
                  <td>{c.tags}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows
        .filter((c) => selected === c.client)
        .map((c) => (
          <article key={c.client} id={'c' + c.client}>
            <h2>{c.name}</h2>
            <Chat slug={p.slug} client={c.client} />
            <p>
              {c.city} · Age {c.age}
            </p>
            <p>Concern · {c.concern}</p>
            <p>History · {c.history}</p>
            {c.answers.map((a) => (
              <p key={a._id}>
                {a.label} · {a.value}
              </p>
            ))}
            <small>
              Consent {c.consentVersion} · {local(c.consentAt)}
            </small>
            <Form
              label="Update client"
              save={async (d) => {
                await api('/client', { ...d, client: c.client })
                reload()
              }}
            >
              <label>
                Tags
                <input name="tags" defaultValue={c.tags} />
              </label>
              <label>
                Status
                <Choice name="status" defaultValue={c.status}>
                  <option>active</option>
                  <option>archived</option>
                </Choice>
              </label>
            </Form>
            <h3>Payment history</h3>
            {!p.payments.some((x) => x.client === c.client) && (
              <p>No payments yet.</p>
            )}
            {p.payments
              .filter((x) => x.client === c.client)
              .map((x) => (
                <p key={x._id}>
                  {x.simulation ? 'Simulation' : 'Test'} · {x.status} · ₹
                  {x.amount / 100} · {x.units} sessions{' '}
                  {x.status === 'paid' && (
                    <>
                      <br />
                      {local(x.paidAt)} ·{' '}
                      <a href={base + '/invoice/' + x._id}>Invoice</a>
                    </>
                  )}
                </p>
              ))}
            <h3>Visits and notes</h3>
            {c.historyRows.map((s) => (
              <div key={s._id}>
                <p>
                  {local(s.time)} · {s.status} · ₹{s.fee} ·{' '}
                  {s.payment
                    ? p.demo
                      ? 'Simulated payment'
                      : 'Test payment'
                    : 'Unpaid'}
                </p>
                <Notes s={s} />
              </div>
            ))}
          </article>
        ))}
    </section>
  )
}
