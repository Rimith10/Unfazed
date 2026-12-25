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
  const [email, remember] = useState('')
  if (step === 'forgot' || step === 'reset') {
    const reset = step === 'reset'
    return (
      <section style={{ maxWidth: 500, margin: '4vh auto' }}>
        <h1>{reset ? 'Choose a new password' : 'Forgot your password?'}</h1>
        <p role="status">{reset ? hint : 'Enter your account email to receive a six-digit reset code.'}</p>
        <Form key={step} label={reset ? 'Reset password' : 'Send reset code'}
          save={async (data) => {
            if (!reset) {
              const result = await api('/auth/forgot-password', data)
              remember(data.email.trim())
              set(result.message)
              go('reset')
              return
            }
            if (data.password !== data.confirm) throw Error('The passwords do not match.')
            const result = await api('/auth/reset-password', {
              email, otp: data.otp, password: data.password,
            })
            set(result.message)
            go('login')
          }}>
          <label>Email
            <input name="email" type="email" autoComplete="username" defaultValue={email}
              required maxLength={254} readOnly={reset} />
          </label>
          {reset && <>
            <label>Six-digit code · expires in 10 minutes
              <input required name="otp" pattern="[0-9]{6}" maxLength={6}
                inputMode="numeric" autoComplete="one-time-code" />
            </label>
            <label>New password · 12 characters minimum
              <input required name="password" type="password" minLength={12} autoComplete="new-password" />
            </label>
            <label>Confirm new password
              <input required name="confirm" type="password" minLength={12} autoComplete="new-password" />
            </label>
          </>}
        </Form>
        {reset && <p><button type="button" onClick={() => go('forgot')}>
          Change email or resend after 60 seconds
        </button></p>}
        <a href={'/login' + location.search}>Back to login</a>
      </section>
    )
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
          if (step === 'login') data.remember = data.remember === 'on'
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
            {step === 'login' && (
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input type="checkbox" name="remember" style={{ accentColor: '#203d30' }} />
                Remember me
              </label>
            )}
          </>
        )}
      </Form>
      {step === 'login' && (
        <p><button type="button" onClick={() => go('forgot')}>Forgot password?</button></p>
      )}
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

