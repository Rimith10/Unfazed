const crypto = require('node:crypto')
const config = require('../config/billing.json')
const PDF = require('pdfkit')
const Payment = {
  client: String,
  session: String,
  order: String,
  transaction: String,
  status: String,
  amount: Number,
  rate: Number,
  platformFee: Number,
  net: Number,
  units: Number,
  left: Number,
  expiry: Date,
  paidAt: Date,
  simulation: Boolean,
  invoicePDF: String,
}
function configured() {
  const {
    RAZORPAY_KEY_ID: id,
    RAZORPAY_KEY_SECRET: key,
    RAZORPAY_WEBHOOK_SECRET: secret,
  } = process.env
  return id?.startsWith('rzp_test_') && key && secret
}
async function order(amount, demo) {
  if (demo) return 'mock_' + crypto.randomUUID()
  if (!configured())
    throw Object.assign(Error('Razorpay test configuration required'), {
      public: true,
      status: 503,
    })
  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization:
        'Basic ' +
        Buffer.from(
          process.env.RAZORPAY_KEY_ID + ':' + process.env.RAZORPAY_KEY_SECRET,
        ).toString('base64'),
    },
    body: JSON.stringify({ amount, currency: config.currency }),
    signal: AbortSignal.timeout(12000),
  })
  const data = await r.json()
  if (!r.ok || !data.id) throw Error('Order failed')
  return data.id
}
async function available(p, s) {
  const owner = await require('../models/therapist').findById(p.id)
  return (
    owner?.isActive &&
    owner.isEmailVerified &&
    owner.isProfileComplete &&
    owner.services.includes(s.service) &&
    owner.fee === s.fee &&
    p.hours?.duration === s.duration &&
    !require('../schedule').expired(s) &&
    require('../schedule')
      .slots({
        hours: p.hours,
        sessions: p.sessions.filter((x) => x.id !== s.id),
      })
      .includes(s.time)
  )
}
async function settle(p, pay, id) {
  if (pay.status !== 'pending') return
  const s = p.sessions.id(pay.session)
  pay.transaction = id
  pay.paidAt = new Date()
  if (!s || !(await available(p, s)) || s.status === 'cancelled' || s.payment) {
    pay.status = 'review'
    return
  }
  pay.status = 'paid'
  pay.left = pay.units - 1
  pay.expiry = new Date(Date.now() + config.validDays * 86400000)
  confirm(p, s, pay.order)
  const owner = await require('../models/therapist').findById(p.id)
  pay.invoicePDF = (await invoice(pay, owner.name, s.name, s)).toString(
    'base64',
  )
  require('./notifications').notify(
    p,
    s,
    'Payment recorded · ' + (pay.simulation ? 'simulation' : 'test'),
  )
}
function confirm(p, s, order) {
  s.payment = order
  if (s.status === 'reserved') {
    s.status = 'confirmed'
    require('./notifications').booked(p, s)
  }
}
function webhook(Practice) {
  return async (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET
    if (!configured() || !Buffer.isBuffer(req.body)) return res.sendStatus(403)
    const expected = crypto
      .createHmac('sha256', secret)
      .update(req.body)
      .digest()
    const raw = req.get('x-razorpay-signature') || ''
    if (!/^[a-f0-9]{64}$/i.test(raw)) return res.sendStatus(403)
    const sig = Buffer.from(raw, 'hex')
    if (
      sig.length !== expected.length ||
      !crypto.timingSafeEqual(sig, expected)
    )
      return res.sendStatus(403)
    const event = JSON.parse(req.body)
    if (event.event !== 'payment.captured') return res.sendStatus(204)
    const e = event.payload?.payment?.entity || {}
    if (typeof e.order_id !== 'string' || !e.id || e.status !== 'captured')
      return res.sendStatus(400)
    const p = await Practice.findOne({ 'payments.order': e.order_id })
    const pay = p?.payments.find((x) => x.order === e.order_id)
    if (
      !pay ||
      pay.simulation ||
      e.amount !== pay.amount ||
      e.currency !== config.currency
    )
      return res.sendStatus(400)
    if (pay.status === 'cancelled') {
      pay.status = 'review'
      pay.transaction = e.id
      await p.save()
    } else if (pay.status === 'pending') {
      await settle(p, pay, e.id)
      await p.save()
    }
    res.sendStatus(204)
  }
}
function invoice(pay, owner, client, session) {
  const pdf = new PDF({ margin: 56 })
  const result = new Promise((resolve, reject) => {
    const chunks = []
    pdf.on('data', (chunk) => chunks.push(chunk))
    pdf.on('end', () => resolve(Buffer.concat(chunks)))
    pdf.on('error', reject)
  })
  pdf
    .fillColor('#203d30')
    .fontSize(26)
    .text('Unfazed  /  ' + (pay.simulation ? 'SIMULATED' : 'TEST') + ' invoice')
  pdf
    .moveDown()
    .fontSize(12)
    .text('Test payment - no real money was charged. No tax credit.')
  for (const line of [
    'Receipt ' + pay.id,
    'Booking ' + pay.session,
    'Therapist: ' + owner,
    'Client: ' + client,
    ...(session
      ? [
          new Date(session.time).toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
          }) + ' IST',
          session.service + ' / ' + session.duration + ' min',
        ]
      : []),
    'Status: ' + pay.status + ' / ' + pay.paidAt.toISOString(),
    'Generated ' + new Date().toISOString(),
    'Transaction ' + pay.transaction,
    pay.units + ' sessions x INR ' + pay.rate,
    'GST ' + config.taxPercent + '% (demo)',
    'Total INR ' + pay.amount / 100,
  ])
    pdf.moveDown().text(line)
  pdf.end()
  return result
}
module.exports = {
  available,
  Payment,
  order,
  settle,
  webhook,
  invoice,
  config,
  confirm,
}
