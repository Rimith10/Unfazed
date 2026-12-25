import { useState, useId } from 'react'
export function Form({ children, save, label = 'Save' }) {
  const id = useId()
  function invalid(el, message) {
    if (!el) return
    el.setAttribute('aria-invalid', 'true')
    el.setAttribute('aria-describedby', id)
    const details = el.closest('details')
    if (details) details.open = true
    setError(true)
    say(message)
  }
  const [busy, set] = useState(false),
    [msg, say] = useState('')
  const [error, setError] = useState(false)
  return (
    <form
      aria-busy={busy}
      onInvalid={(e) => {
        if (
          e.target ===
          e.currentTarget.querySelector(
            'input:invalid,textarea:invalid,select:invalid',
          )
        )
          invalid(e.target, e.target.validationMessage)
      }}
      onInput={(e) => {
        e.target.removeAttribute('aria-invalid')
        e.target.removeAttribute('aria-describedby')
        setError(false)
        say('')
      }}
      onSubmit={async (e) => {
        e.preventDefault()
        const form = e.currentTarget
        if (busy) return
        for (const field of form.elements) {
          if (
            field.required &&
            typeof field.value === 'string' &&
            !field.value.trim()
          ) {
            invalid(field, 'Please enter a value.')
            field.focus()
            return
          }
        }
        set(true)
        setError(false)
        say('')
        try {
          say(
            (await save(Object.fromEntries(new FormData(form)), form)) ||
              'Saved',
          )
        } catch (err) {
          setError(true)
          say(err.message)
          const r = err.cause?.response?.data
          const field = r?.field || r?.errors?.[0]?.field
          const el = field && form.elements.namedItem(field)
          if (el) {
            invalid(el, err.message)
            requestAnimationFrame(() => el.focus())
          }
        } finally {
          set(false)
        }
      }}
    >
      <fieldset disabled={busy}>
        {children}
        <button>{busy ? 'Working…' : label}</button>
      </fieldset>
      <p id={id} role={error ? 'alert' : 'status'}>
        {msg} {/upgrade/i.test(msg) && <a href="/pricing">View plans</a>}
      </p>
    </form>
  )
}

