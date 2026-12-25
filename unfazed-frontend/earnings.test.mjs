import test from 'node:test'
import assert from 'node:assert/strict'
import { ledger } from './src/pages/paymentData.js'

const paid = { status: 'paid', amount: 150000, net: 142500, platformFee: 7500,
  order: 'package', session: '1', paidAt: '2026-12-31T18:30:00Z' }
const payments = [paid, { ...paid, session: '3', order: 'hold', status: 'pending' },
  { ...paid, session: '4', order: 'late', status: 'review' }]
test('Packages are counted once. Unpaid, review and expired bookings stay visible.', () => {
  const sessions = [
    { _id: '1', payment: 'package' }, { _id: '2', payment: 'package' },
    { _id: '3' }, { _id: '4' }, { _id: '5', status: 'expired' }, { _id: '6' },
  ].map((s,i) => ({ ...s, time: 6-i }))
  const rows = ledger({payments, sessions})
  assert.deepEqual(rows.map(r => r.status), ['Paid','Paid','Unpaid','Review','Closed','Unpaid'])
  assert.equal(rows[1].credit, true)
  assert.equal(rows[0].credit, false)
})
