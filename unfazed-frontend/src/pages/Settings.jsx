import { useState } from 'react'
import { api } from '../api'
import { Form } from './Form'
import { Password } from './Password'
export function Settings({user}) {
  const [email,setEmail]=useState('')
  return <div className="account-settings">
    {user.profile && <a className="portal-action" href="#profile">Edit practice & qualifications</a>}
    <details open><summary>Personal details</summary>
      <Form label="Save details" save={async d=>{ await api('/auth/settings',d); location.reload() }}>
        <label>Full name<input name="name" required minLength={2} maxLength={100} defaultValue={user.name}/></label>
        <label>Phone number (optional, private)<input name="phone" type="tel" autoComplete="tel" defaultValue={user.phone||''} placeholder="+91" maxLength={16}/></label>
        <Password/>
      </Form>
    </details>
    <details><summary>Change email</summary>
      {email ? <>
        <p>Enter the code sent to {email}. Sign in again after verification.</p>
        <Form key="verify" label="Verify & update email" save={async d=>{
          await api('/auth/email-change',{...d,email}); location.replace('/login')
        }}>
          <label>Verification code<input required inputMode="numeric" autoComplete="one-time-code" name="otp" pattern="[0-9]{6}"/></label>
        </Form>
        <button onClick={()=>setEmail('')}>Change address or resend</button>
      </> : <Form key="send" label="Send verification code" save={async d=>{
        await api('/auth/email-code',d); setEmail(d.email.trim())
      }}>
        <label>New email<input name="email" type="email" maxLength={254} required/></label>
        <Password/>
      </Form>}
    </details>
    <details><summary>Change password</summary>
      <p>You’ll sign in again on all devices.</p>
      <Form label="Update password" save={async d=>{
        if(d.newPassword!==d.confirm) throw Error('Passwords must match.')
        await api('/auth/settings',{password:d.password,newPassword:d.newPassword})
        location.replace('/login')
      }}>
        <Password/>
        <Password label="New password · 12 characters minimum" name="newPassword" minLength={12} autoComplete="new-password"/>
        <Password label="Confirm new password" name="confirm" minLength={12} autoComplete="new-password"/>
      </Form>
    </details>
  </div>
}
