import { useState } from 'react'
import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { rupees } from './paymentData'
import { Breakdown } from './Earnings'

export default function Earnings({ summary }) {
  const [weekly, set] = useState(false)
  if (!summary) return <p>Revenue summary unavailable.</p>
  const data = weekly ? summary.week : summary.month
  const total = key => data.reduce((sum, b) => sum + b[key], 0)
  return (
    <section className="income">
      <div className="income-head">
        <h2>Revenue</h2>
        <div className="workspace-switch" role="group" aria-label="Revenue period">
          <button aria-pressed={!weekly} onClick={() => set(false)}>Monthly</button>
          <button aria-pressed={weekly} onClick={() => set(true)}>Weekly</button>
        </div>
      </div>
      <small>{weekly ? 'Last 7 days' : 'Last 6 months'} · India time · Test payments only</small>
      <Breakdown gross={total('gross')} fees={total('fees')} net={total('net')} />
      <div className="income-head"><strong>Net earnings</strong><a href="#billing">View payments →</a></div>
      <ResponsiveContainer width="100%" height={180}>
        <AreaChart data={data} margin={{ left: 13, right: 13, top: 16 }}>
          <defs>
            <linearGradient id="income-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#49866a" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#49866a" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#e1ebe4" strokeDasharray="4 4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} fontSize={12} />
          <Tooltip labelFormatter={(_, items) => items?.[0]?.payload?.title}
            formatter={value => [rupees(value), 'Net']} />
          <Area dataKey="net" type="monotone" stroke="#326b53" strokeWidth={2.5}
            fill="url(#income-fill)" dot={{ r: 3, fill: '#326b53' }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
      {!total('gross') && <p>No payments received in this period.</p>}
      <details>
        <summary>View earnings by {weekly ? 'day' : 'month'}</summary>
        {data.map(b => <p key={b.start}>{b.title} · {rupees(b.net)}</p>)}
      </details>
    </section>
  )
}
