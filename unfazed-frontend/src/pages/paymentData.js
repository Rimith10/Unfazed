const india = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric',
})
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
export const rupees = paise => money.format(paise / 100)

export function earnings(payments, weekly, now = Date.now()) {
  const date = new Date(+now + 330 * 60000)
  const buckets = Array.from({ length: weekly ? 7 : 6 }, (_, i) => {
    const start = weekly
      ? Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + i - 6)
      : Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + i - 5, 1)
    return {
      start: start - 330 * 60000,
      label: india.format(start).split(' ')[weekly ? 0 : 1],
      title: weekly ? india.format(start) : india.format(start).slice(2),
      gross: 0, fees: 0, net: 0,
    }
  })
  for (const p of payments) {
    if (p.status !== 'paid' || !p.paidAt) continue
    const time = Date.parse(p.paidAt)
    const b = buckets.findLast(x => x.start <= time)
    if (!b || time > now) continue
    b.gross += p.amount
    b.fees += p.platformFee
    b.net += p.net
  }
  return buckets
}

export function ledger({ payments, sessions }) {
  const byOrder = new Map(payments.map(p => [p.order, p]))
  const bySession = new Map(payments.map(p => [p.session, p]))
  return sessions.map(s => {
    const direct = bySession.get(s._id)
    const p = byOrder.get(s.payment) || direct
    const credit = p?.status === 'paid' && p.session !== s._id
    const status = direct?.status === 'review' ? 'Review'
      : p?.status === 'paid' ? 'Paid'
      : ['expired', 'cancelled'].includes(s.status) ? 'Closed' : 'Unpaid'
    return { s, p, credit, status }
  }).sort((a, b) => b.s.time - a.s.time)
}
