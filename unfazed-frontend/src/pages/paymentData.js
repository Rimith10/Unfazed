const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
export const rupees = paise => money.format(paise / 100)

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
