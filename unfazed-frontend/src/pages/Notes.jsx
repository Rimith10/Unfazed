import { Choice } from '../Choice'
import { useState, useRef } from 'react'
import { api } from '../api'
import { local, reload } from './utils'
import { Form } from './Form'
function RichNote() {
  const ref = useRef()
  const [value, set] = useState('')
  function wrap(marker) {
    const { selectionStart: a, selectionEnd: b } = ref.current
    set(
      value.slice(0, a) + marker + value.slice(a, b) + marker + value.slice(b),
    )
    requestAnimationFrame(() => {
      ref.current.focus()
      ref.current.setSelectionRange(a + marker.length, b + marker.length)
    })
  }
  return (
    <>
      <button type="button" onClick={() => wrap('**')}>
        <b>Bold</b>
      </button>
      <button type="button" onClick={() => wrap('_')}>
        <i>Italic</i>
      </button>
      <label>
        Note · select text to format
        <textarea
          ref={ref}
          required
          name="body"
          rows="6"
          maxLength={8000}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      </label>
    </>
  )
}
export function Notes({ s, edit = false }) {
  const [format, set] = useState('Freeform')
  return (
    <>
      {s.notes.map((n) => (
        <div key={n._id}>
          <strong>
            {n.type} · {n.format} · {local(n.created)}
          </strong>
          <p>
            {n.body
              .split(/(\*\*[^*]+\*\*|_[^_]+_)/g)
              .map((v, i) =>
                i % 2 ? (
                  v.startsWith('_') ? (
                    <em key={i}>{v.slice(1, -1)}</em>
                  ) : (
                    <b key={i}>{v.slice(2, -2)}</b>
                  )
                ) : (
                  v
                ),
              )}
          </p>
        </div>
      ))}
      {edit && (
        <details>
          <summary>Write note</summary>
          <Form
            label="Save note"
            save={async (d, form) => {
              if (d.format !== 'Freeform')
                d.body = [...d.format].map((k) => k + ' · ' + d[k]).join('\n')
              await api('/notes', { ...d, id: s._id })
              form.reset()
              reload()
            }}
          >
            <label>
              Visibility
              <Choice name="type">
                <option>private</option>
                <option>shared</option>
              </Choice>
            </label>
            <label>
              Template
              <Choice name="format" onChange={(e) => set(e.target.value)}>
                <option>Freeform</option>
                <option>SOAP</option>
                <option>DAP</option>
              </Choice>
            </label>
            {format === 'Freeform' ? (
              <RichNote />
            ) : (
              [...format].map((k) => (
                <label key={k}>
                  {k}
                  <textarea name={k} required maxLength={1800} />
                </label>
              ))
            )}
          </Form>
        </details>
      )}
    </>
  )
}
