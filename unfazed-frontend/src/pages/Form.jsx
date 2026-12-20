import { useState } from 'react'
export function Form({ children, save, label = 'Save' }) {
  const [busy, set] = useState(false),
    [msg, say] = useState('')
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        const form = e.currentTarget
        if (busy) return
        set(true)
        say('')
        try {
          say(
            (await save(Object.fromEntries(new FormData(form)), form)) ||
              'Saved',
          )
        } catch (err) {
          say(err.message)
        } finally {
          set(false)
        }
      }}
    >
      <fieldset disabled={busy}>
        {children}
        <button>{busy ? 'Working…' : label}</button>
      </fieldset>
      <p role="status">
        {msg} {/upgrade/i.test(msg) && <a href="/pricing">View plans</a>}
      </p>
    </form>
  )
}
