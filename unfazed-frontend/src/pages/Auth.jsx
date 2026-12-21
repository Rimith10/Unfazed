import { Choice } from '../Choice'
import { useState } from 'react'
import { api } from '../api'
import { path } from './utils'
import { Form } from './Form'
export function Auth() {
  const [step, go] = useState(path === 'signup' ? 'register' : path),
    [hint, set] = useState('')
  const register = step === 'register',
    verify = step === 'verify'
  function pending(r) {
    history.replaceState(null, '', '/verify' + location.search)
    set(r.demoCode ? 'Local demo inbox · ' + r.demoCode : r.message)
    go('verify')
  }
  const label = verify ? 'Verify email' : register ? 'Create account' : 'Log in'
  return (
    <section style={{ maxWidth: 500, margin: '4vh auto' }}>
      <h1>{label}</h1>
      <p role="status">{hint}</p>
      <Form
        key={step}
        label={label}
        save={async (data) => {
          const r = await api('/auth/' + (verify ? 'verify-otp' : step), data)
          if (r.pending) {
            pending(r)
            return ''
          }
          if (verify) {
            history.replaceState(null, '', '/login' + location.search)
            go('login')
            set(r.message)
            return
          }
          const dest = new URLSearchParams(location.search).get('practice')
          location.assign(
            dest && /^[a-z0-9-]+$/.test(dest) ? '/' + dest : '/dashboard',
          )
        }}
      >
        {register && (
          <>
            <label>
              Full name
              <input
                required
                pattern=".*\S.*"
                minLength={2}
                maxLength={100}
                name="name"
              />
            </label>
            <label>
              Account type
              <Choice name="role">
                <option value="client">Client</option>
                <option value="therapist">Therapist</option>
              </Choice>
            </label>
          </>
        )}
        {verify ? (
          <label>
            Six-digit code · expires in 10 minutes
            <input
              required
              name="otp"
              pattern="[0-9]{6}"
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </label>
        ) : (
          <>
            <label>
              Email
              <input name="email" maxLength={254} type="email" required />
            </label>
            <label>
              Password · 12 characters minimum
              <input
                name="password"
                type="password"
                required
                minLength={12}
                autoComplete={register ? 'new-password' : 'current-password'}
              />
            </label>
          </>
        )}
      </Form>
      {verify && (
        <Form
          label="Resend after 60 seconds"
          save={async () => {
            const result = await api('/auth/send-otp', {})
            if (!result.success) throw Error(result.message)
            pending(result)
            return result.demoCode
              ? 'New demo code ready.'
              : 'Check your inbox.'
          }}
        />
      )}
      <a href={(register ? '/login' : '/register') + location.search}>
        {register ? 'Already registered? Log in' : 'Create an account'}
      </a>
      {verify && <a href={'/login' + location.search}> · Resume via login</a>}
    </section>
  )
}
