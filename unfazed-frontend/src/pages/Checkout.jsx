import { Choice } from '../Choice'
import { api } from '../api'
import { local, reload } from './utils'
import { Form } from './Form'
export function Checkout({ s, p }) {
  if (s.payment || !['confirmed', 'reserved'].includes(s.status)) return null
  const pending = p.payments.find(
    (x) => x.session === s._id && x.status === 'pending',
  )
  return (
    <Form
      label={
        p.demo ? 'Simulate payment / use credit' : 'Continue to test checkout'
      }
      save={async (d) => {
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
        new window.Razorpay({
          ...r,
          name: 'Unfazed · Test',
          handler: () => reload(),
        }).open()
        return 'Awaiting signed payment confirmation. Refresh after checkout.'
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
  )
}
