import { useState } from 'react'
import { base } from '../api'
import { local } from './utils'
import { ledger, rupees } from './paymentData'
import './earnings.css'

export function Breakdown({ gross, fees, net }) {
  return (
    <dl className="income-values">
      <div><dt>Payments received</dt><dd>{rupees(gross)}</dd></div>
      <div><dt>Platform fees</dt><dd>{rupees(fees)}</dd></div>
      <div><dt>Net earnings</dt><dd>{rupees(net)}</dd></div>
    </dl>
  )
}

export function Payments({ practice }) {
  const [filter, choose] = useState('All')
  const rows = ledger(practice)
  const visible = rows.filter(r => filter === 'All' || r.status === filter)
  const paid = practice.payments.filter(p => p.status === 'paid')
  const total = key => paid.reduce((sum, p) => sum + p[key], 0)
  return (
    <section className="income" id="billing">
      <h2>Payment history</h2>
      <small>All time · Test payments only · Packages counted once at purchase</small>
      <Breakdown gross={total('amount')} fees={total('platformFee')} net={total('net')} />
      <div className="workspace-switch" role="group" aria-label="Filter bookings by payment">
        {['All', 'Paid', 'Unpaid', 'Review', 'Closed'].map(k => (
          <button key={k} aria-pressed={k === filter} onClick={() => choose(k)}>{k}</button>
        ))}
      </div>
      {!visible.length && <p>No matching bookings.</p>}
      {visible.map(({s, p, credit, status}) => (
        <article key={s._id}>
          <div className="income-head">
            <h3>{s.name}</h3>
            <strong className={'income-tag tag-' + status}>
              {status === 'Closed' ? 'Unpaid · closed' : credit ? 'Paid · package credit' : status}
            </strong>
          </div>
          <p>{local(s.time)} · {s.service} · {s.status}</p>
          {status === 'Paid' ? (
            <>
              {credit ? <p>Covered by an existing package. No additional charge.</p> :
                <p>{p.units} × {rupees(p.rate * 100)} · Received {rupees(p.amount)} · Fee {rupees(p.platformFee)} · Net {rupees(p.net)}</p>}
              <small>Paid {local(new Date(p.paidAt).getTime())} · {p.transaction}</small>
              <p><a href={base + '/invoice/' + p._id}>{credit ? 'Download package invoice' : 'Download invoice'}</a></p>
            </>
          ) : status === 'Review' ? (
            <p>Payment requires reconciliation · {rupees(p.amount)} · {p.transaction}</p>
          ) : (
            <p>Session fee {rupees(s.fee * 100)} · {status === 'Closed' ? 'No payment due' :
              p?.status === 'pending' ? 'Awaiting payment of ' + rupees(p.amount) : 'Checkout not started'}</p>
          )}
        </article>
      ))}
    </section>
  )
}
