import { Choice } from '../Choice'
import { useState } from 'react'
import { api } from '../api'
import { local, reload } from './utils'
import { Form } from './Form'
export function Checkout({ s, p }) {
  const [status, say] = useState('')
  if (s.payment || !['confirmed', 'reserved'].includes(s.status)) return null
  const pending = p.payments.find(
    (x) => x.session === s._id && x.status === 'pending',
  )
  return (
    <div className="checkout-panel">
      <h3>{p.demo ? 'Simulated checkout' : 'Razorpay test checkout'}</h3>
      <p>
        {p.owner} · {s.service} · {s.duration} min · {local(s.time)}
      </p>
      <p>
        ₹{s.fee} per session · No additional charges. No real money will be
        charged.
      </p>
      <Form
        label={
          p.demo ? 'Simulate payment / use credit' : 'Continue to test checkout'
        }
        save={async (d) => {
          say('')
          const r = await api('/checkout', { id: s._id, ...d })
          if (r.paid) return reload()
          if (!window.Razorpay)
            await new Promise((ok, no) => {
              const tag = document.createElement('script')
              tag.src = 'https://checkout.razorpay.com/v1/checkout.js'
              tag.onload = ok
              tag.onerror = () => no(Error('Checkout unavailable'))
              document.head.append(tag)
            })
          const checkout = new window.Razorpay({
            ...r,
            name: 'Unfazed · Test',
            modal: {
              ondismiss: () =>
                say('Checkout closed. Check billing or use the simulation below.'),
            },
            handler: async () => {
              say('Verifying payment…')
              for (let i = 0; i < 10; i++) {
                await new Promise((resolve) => setTimeout(resolve, 1500))
                const rows = await api('/desk').catch(() => [])
                if (
                  rows.some((row) =>
                    row.sessions.some((x) => x._id === s._id && x.payment),
                  )
                )
                  return reload()
              }
              say('Confirmation pending. Check billing before retrying.')
            },
          })
          checkout.on('payment.failed', () =>
            say('Payment failed. Retry or choose the separate simulation below.'),
          )
          checkout.open()
          return 'Check your payment status in billing.'
        }}
      >
        <label>
          Advance payment · packages valid {p.validDays} days
          <Choice name="units">
            {(pending ? [pending.units] : p.sizes).map((n) => (
              <option value={n} key={n}>
                {n} × ₹{s.fee} = ₹{s.fee * n}
              </option>
            ))}
          </Choice>
        </label>
        <label>
          Or redeem an existing package
          <Choice name="credit">
            <option value="">New payment</option>
            {p.payments
              .filter(
                (x) =>
                  x.left && x.rate === s.fee && Date.parse(x.expiry) > s.time,
              )
              .map((x) => (
                <option key={x._id} value={x._id}>
                  {x.left} left · {local(x.expiry)}
                </option>
              ))}
          </Choice>
        </label>
      </Form>
      {p.canSimulate && !p.demo && (
        <details className="simulation">
          <summary>QR or UPI unavailable? Try a simulation</summary>
          <p>This confirms one session with a simulated invoice. No bank payment is recorded. Close Razorpay first.</p>
          <Form label="Simulate one session & generate invoice" save={async()=>{
            const result=await api('/checkout',{id:s._id,units:1,simulate:true})
            if(result.paid) reload()
            else throw Error('Check billing before trying again.')
          }}/>
        </details>
      )}
      {p.demo && (
        <button
          type="button"
          onClick={() =>
            say(
              'Simulated decline. No money was charged. Retry above or cancel your reservation.',
            )
          }
        >
          Preview a declined payment
        </button>
      )}
      <p role="status">{status}</p>
      {s.status === 'reserved' && (
        <Form
          label="Cancel reservation"
          save={async () => {
            if(!confirm('Release this reservation?'))return 'Reservation kept'
            await api('/release', { id: s._id })
            reload()
          }}
        />
      )}
    </div>
  )
}
