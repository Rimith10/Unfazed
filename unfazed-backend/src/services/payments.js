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
  invoiceVersion: Number,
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
  pay.invoiceVersion = 2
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
  const pdf = new PDF({ size: 'A4', margin: 0 })
  const result = new Promise((resolve, reject) => {
    const chunks = []
    pdf.on('data', (chunk) => chunks.push(chunk))
    pdf.on('end', () => resolve(Buffer.concat(chunks)))
    pdf.on('error', reject)
  })
  const green = '#193f34', muted = '#526c62', pale = '#edf4ef'
  const box = (x,y,w,h,color) => pdf.rect(x,y,w,h).fill(color)
  const line = (x,y,w) => box(x,y,w,0.7,'#cedbd3')
  const label = (value,x,y,w,size=11,bold=false,color=green,align='left') => {
    const str = String(value ?? '-').replace(/[\r\n\t]+/g, ' ')
    pdf.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color)
    while (size > 8 && pdf.widthOfString(str) > w) pdf.fontSize(--size)
    pdf.text(str,x,y,{width:w,height:size*1.35,ellipsis:true,align})
  }
  const date = value => new Date(value).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day:'2-digit', month:'short', year:'numeric',
    hour:'2-digit', minute:'2-digit', hour12:false,
  }) + ' IST'
  const amount = value => (value/100).toLocaleString('en-IN', {
    minimumFractionDigits:2, maximumFractionDigits:2,
  })
  const field = (key,value,x,y,w) => {
    label(key,x,y,w,9,true,muted)
    label(value,x,y+17,w,12,true)
  }
  box(0,0,596,9,green)
  pdf.font('Times-Bold').fontSize(32).fillColor(green).text('Unfazed',44,40)
  label('PAYMENT RECEIPT',300,42,251,15,true,green,'right')
  label(pay.simulation ? 'SIMULATION' : 'TEST PAYMENT',300,64,251,9,true,muted,'right')
  line(44,94,507)
  field('INVOICE NUMBER',pay.id,44,118,245)
  field('PAID ON',date(pay.paidAt),313,118,238)
  field('BILLED TO',client,44,173,245)
  field('THERAPIST',owner,313,173,238)
  box(44,231,507,56,pale)
  field('APPOINTMENT',session ? date(session.time) : '-',56,243,228)
  field('BOOKING REFERENCE',pay.session,313,243,225)
  label('SERVICE DETAILS',44,316,200,10,true)
  label('All amounts in INR',300,316,251,10,false,muted,'right')
  box(44,338,507,32,green)
  const columns = [[56,189],[251,44],[306,100],[419,120]]
  ;['Description','Qty','Unit fee','Amount'].forEach((v,i) =>
    label(v,columns[i][0],349,columns[i][1],10,true,'white',i ? 'right':'left'))
  label(session?.service || 'Consultation',56,386,189,12,true)
  label([session && session.duration + ' min',pay.units > 1 ? 'Session package' : 'Single session'].filter(Boolean).join('  /  '),
    56,406,189,10,false,muted)
  ;[pay.units,amount(pay.rate*100),amount(pay.amount)].forEach((v,i) =>
    label(v,columns[i+1][0],387,columns[i+1][1],11,false,green,'right'))
  line(44,433,507)
  const tax = pay.amount - Math.round(pay.rate*100*pay.units)
  const row = (title,value,y,bold=false) => {
    label(title,283,y,124,11,bold)
    label(amount(value),412,y,127,11,bold,green,'right')
  }
  row('Subtotal',pay.amount-tax,455)
  row('GST (' + config.taxPercent + '%)',tax,484)
  box(271,510,280,36,pale)
  row('Total paid',pay.amount,522,true)
  row('Balance due',0,562)
  box(44,455,78,27,pale)
  label('PAID',44,464,78,10,true,green,'center')
  label(pay.simulation ? 'Simulated checkout' : 'Razorpay Test Mode',44,498,216,11,true)
  label('Transaction ID',44,524,216,10,false,muted)
  label(pay.transaction,44,541,218,10)
  line(44,618,507)
  label('Payment summary',44,643,507,13,true)
  label('The total includes all client charges. No additional platform fee is due.',44,668,507,11)
  box(44,731,507,54,pale)
  label('Student project  /  Test receipt only',57,743,480,10,true)
  label('No real money was charged. This document cannot be used for tax credit.',57,760,480,10)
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

