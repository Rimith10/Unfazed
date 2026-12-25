const mongoose = require('mongoose')
const User = require('./models/therapist')
const protect = require('./middleware/authMiddleware')
const router = require('express').Router()
function check(ok, message = 'Invalid details', status = 400) {
  if (!ok) throw Object.assign(new Error(message), { public: true, status })
}
function text(s, max = 100) {
  check(typeof s === 'string' && s.trim() && s.length <= max)
  return s.trim()
}
function fields(s, max) {
  return [
    ...new Set(
      text(s, 500)
        .split(',')
        .map((v) => text(v, max)),
    ),
  ]
}
const { slots, matches, parse, expired } = require('./schedule')
const Client = {
  answers: [{ label: String, value: String }],
  client: String,
  name: String,
  age: Number,
  city: String,
  concern: String,
  history: String,
  consent: Boolean,
  consentAt: Date,
  consentVersion: String,
  tags: String,
  status: String,
}
const billing = require('./services/payments')
const SessionNote = {
  type: { type: String, enum: ['private', 'shared'] },
  format: String,
  body: String,
  created: Date,
}
const intake = require('./services/intake')
const revenue = require('./services/revenue')
const Session = {
  creditReturned: Boolean,
  meeting: String,
  review: { rating: Number, comment: String, sent: Date },
  emailUpdates: Boolean,
  sample: Boolean,
  notes: [SessionNote],
  holdUntil: Number,
  payment: String,
  client: String,
  name: String,
  service: String,
  fee: Number,
  time: Number,
  duration: Number,
  buffer: Number,
  status: String,
}
const notices = require('./services/notifications')
const Message = {
  client: String,
  from: String,
  body: String,
  sent: Date,
  readAt: Date,
}
const Practice = mongoose.model(
  'Practice',
  new mongoose.Schema(
    {
      _id: mongoose.Schema.Types.ObjectId,
      betaExpiresAt: { type: Date, select: false },
      hours: Object,
      questions: [String],
      intakeFields: [mongoose.Schema.Types.Mixed],
      emailWaiters: [String],
      waiters: [String],
      messages: [Message],
      events: [notices.event],
      payments: [billing.Payment],
      clients: [Client],
      sessions: [Session],
    },
    { minimize: false, optimisticConcurrency: true },
  ),
)
const published = {
  isActive: true,
  isEmailVerified: true,
  isProfileComplete: true,
  role: 'therapist',
}
const visible =
  'name profileImage qualification bio specializations languages fee services slug'
router.get('/profiles', async (req, res) => {
  const { slug, language, fee, when } = req.query
  if (req.scope) await require('./beta').ensure(req)
  const filter = { ...published, ...(req.scope ? { space: req.scope } : {}) }
  if (when)
    check(
      ['Today', 'Tomorrow', 'Weekends', 'This Week'].includes(when),
      'Unknown availability',
    )
  if (req.query.tz)
    check(
      typeof req.query.tz === 'string' &&
        require('luxon').IANAZone.isValidZone(req.query.tz),
      'Invalid timezone',
    )
  if (slug) filter.slug = text(slug)
  if (language) filter.languages = text(language, 50)
  const [low, mid, high] = billing.config.feeBands
  const bounds = [
    null,
    { $lt: low },
    { $gte: low, $lt: mid },
    { $gte: mid, $lte: high },
    { $gt: high },
  ]
  if (fee) {
    check(/^[1-4]$/.test(fee))
    filter.fee = bounds[fee]
  }
  const people = await User.find(filter)
    .select(visible)
    .lean()
    .collation({ locale: 'en', strength: 2 })
    .sort({ name: 1 })
  const result = []
  const schedules = new Map()
  if ((when || slug) && people.length) {
    const columns = 'hours sessions.time sessions.status sessions.duration sessions.buffer sessions.holdUntil'
    const practices = await Practice.find({ _id: { $in: people.map(u => u._id) } })
      .select(slug ? columns + ' questions intakeFields' : columns)
      .lean()
    for (const p of practices) schedules.set(String(p._id), p)
  }
  for (const u of people) {
    const { _id, ...profile } = u
    if (when || slug) {
      const p = schedules.get(String(_id))
      const times = slots(p)
      if (when && !matches(times, when, req.query.tz)) continue
      if (slug)
        Object.assign(profile, {
          holdMinutes: billing.config.holdMinutes,
          times,
          fields: intake.fields(p),
          questions: p?.questions || [],
          duration: p?.hours?.duration,
        })
    }
    result.push(profile)
  }
  res.json(result)
})
const { Tier, canAccess } = require('./services/entitlements')
router.get('/plans', async (req, res) =>
  res.json(await Tier.find().sort({ monthly: 1 })),
)
router.get('/share/:slug', require('./services/share')(User, published))
router.use(protect)
router.use((req, res, next) => {
  req.user = req.therapist
  next()
})
router.post('/favourite',async ({user,body,scope},res)=>{
  check(user.role==='client', 'Clients only',403)
  const slug=text(body.slug)
  if(body.save===true){
    check(await User.exists({...published,slug,...(scope?{space:scope}:{})}),'Practice unavailable')
    check(user.favourites.length<100,'Saved practice limit reached')
    user.favourites.addToSet(slug)
  } else user.favourites.pull(slug)
  await user.save()
  res.json(user.favourites)
})
router.post('/profile', async ({ user, body: d }, res) => {
  check(user.role === 'therapist', 'Therapists only', 403)
  check(
    ['number', 'string'].includes(typeof d.fee) &&
      Number.isSafeInteger(+d.fee) &&
      +d.fee > 0 &&
      +d.fee <= billing.config.maxFee,
    'Enter a valid whole rupee fee',
  )
  if (d.profileImage !== undefined) {
    check(typeof d.profileImage==='string' && d.profileImage.length<=40000 && (!d.profileImage || /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(d.profileImage)), 'Choose a smaller photo')
    user.profileImage=d.profileImage
  }
  Object.assign(user, {
    bio: text(d.bio, 1500),
    qualification: text(d.qualification, 200),
    languages: fields(d.languages, 50),
    specializations: fields(d.specializations),
    services: fields(d.services),
    fee: +d.fee,
    isProfileComplete: true,
  })
  await user.save()
  res.json({ slug: user.slug })
})

async function own(user) {
  check(user.role === 'therapist', 'Therapists only', 403)
  return (await Practice.findById(user.id)) || new Practice({ _id: user._id })
}
function openings(p) {
  if (!p.waiters.length || !slots(p).length) return
  for (const client of p.waiters)
    notices.notify(p, { client, emailUpdates: p.emailWaiters.includes(client) }, 'A slot opened · visit the practice to book')
  p.waiters = []
  p.emailWaiters = []
}
router.post('/waitlist', async ({ user, body, scope }, res) => {
  check(user.role === 'client', 'Client only', 403)
  const owner = await User.findOne({
    ...published,
    ...(scope ? { space: scope } : {}),
    slug: text(body.slug),
  })
  check(owner, 'Practice unavailable', 404)
  const p =
    (await Practice.findById(owner.id)) || new Practice({ _id: owner._id })
  check(!slots(p).length, 'Slots are open. Refresh to book.')
  p.emailWaiters = p.emailWaiters.filter(id=>id !== user.id)
  if (body.emailUpdates === 'on') p.emailWaiters.push(user.id)
  if (!p.waiters.includes(user.id)) p.waiters.push(user.id)
  await p.save()
  res.json({})
})
router.post('/questions', async ({ user, body }, res) => {
  const p = await own(user)
  check(
    Array.isArray(body.questions) && body.questions.length <= 8,
    'Up to eight questions',
  )
  const specs = intake.normalize(body.questions)
  p.questions = specs.map(q=>q.label)
  p.intakeFields = body.questions.some(x=>typeof x !== 'string') ? specs : []
  await p.save()
  res.json({})
})
router.post('/hours', async ({ user, body }, res) => {
  const p = await own(user)
  p.hours = parse(body, check)
  openings(p)
  await p.save()
  res.json({})
})
router.post('/block', async ({ user, body }, res) => {
  const p = await own(user)
  check(slots(p).includes(+body.time))
  p.hours.blocked.push(+body.time)
  p.markModified('hours')
  await p.save()
  res.json({})
})
router.get('/desk', async ({ user }, res) => {
  const therapist = user.role === 'therapist'
  const practices = therapist
    ? [await own(user)]
    : await Practice.find({
        $or: [
          { 'sessions.client': user.id },
          { waiters: user.id },
          { 'events.client': user.id },
        ],
      })
  const rows = []
  const owners = therapist ? [user] : await User.find({ _id: { $in: practices.map(p=>p._id) } })
    .select('name slug isActive').lean()
  const byId = new Map(owners.map(owner=>[String(owner._id),owner]))
  for (const p of practices) {
    const owner = byId.get(p.id)
    if (!owner) continue
    const mine = (s) => therapist || s.client === user.id
    rows.push({
      slug: owner.slug,
      owner: owner.name,
      unread: p.messages.filter(m=>mine(m)&&m.from!==user.role&&!m.readAt).length,
      unreadByClient: therapist ? p.messages.filter(m=>m.from==="client"&&!m.readAt).reduce((acc,m)=>{acc[m.client]=(acc[m.client]||0)+1;return acc},Object.create(null)) : undefined,
      closed: !owner.isActive,
      ...(therapist
        ? { summary: await revenue(Practice,p._id), fields: intake.fields(p), questions: p.questions, hours: p.hours, times: slots(p) }
        : {}),
      events: p.events.filter((e) => mine(e) && e.due <= Date.now()).map(({_id,client,session,title,due})=>({_id,client,session,title,due})),
      validDays: billing.config.validDays,
      sizes: billing.config.sizes,
      demo: !!res.app.locals.demo,
      canSimulate: !!res.app.locals.academicRelease,
      payments: p.payments.filter(mine).map((pay) => {
        const data = pay.toObject()
        delete data.invoicePDF
        if (!therapist) {
          delete data.net
          delete data.platformFee
        }
        if (data.status === 'pending' && expired(p.sessions.id(data.session)))
          data.status = 'expired'
        return data
      }),
      clients: therapist
        ? p.clients.map((c) => ({
            ...c.toObject(),
            status: activeClient(p, c)
              ? 'active'
              : c.status === 'active'
                ? 'archived'
                : c.status,
          }))
        : [],
      sessions: p.sessions.filter(mine).map((s) => ({
        ...s.toObject(),
        meeting: s.status === 'confirmed' && s.time+s.duration*60000>Date.now() ? s.meeting : undefined,
        status: expired(s) ? 'expired' : s.status,
        notes: s.notes.filter((n) => therapist || n.type === 'shared'),
      })),
    })
  }
  res.json(rows)
})
router.post('/book', async (req, res) => {
  const { user, body: d } = req
  check(user.role === 'client', 'Client login required', 403)
  const owner = await User.findOne({
    ...published,
    ...(req.scope ? { space: req.scope } : {}),
    slug: text(d.slug),
  })
  check(owner && owner.services.includes(d.service), 'Service unavailable', 404)
  const p = await Practice.findById(owner.id)
  check(
    ['number', 'string'].includes(typeof d.time) && slots(p).includes(+d.time),
    'Slot unavailable. Refresh and choose another.',
    409,
  )
  let record = p.clients.find((c) => c.client === user.id)
  if (!record || !activeClient(p, record)) await capacity(p)
  if (!record) {
    const invalid = (field, message) => res.status(400).json({ field, message })
    if (
      !['number', 'string'].includes(typeof d.age) ||
      !/^\d{2,3}$/.test(String(d.age)) ||
      +d.age < 18 ||
      +d.age > 120
    )
      return invalid('age', 'Enter a whole age from 18 to 120.')
    if (
      d.discuss !== 'on' &&
      (typeof d.concern !== 'string' || !d.concern.trim())
    )
      return invalid(
        'concern',
        'Describe a fictional concern or choose to discuss it directly.',
      )
    if (d.consent !== 'on')
      return invalid('consent', 'Please read the policy and confirm consent.')
    const optional = (s, max) =>
      s == null || (typeof s === 'string' && !s.trim()) ? '' : text(s, max)
    p.clients.push({
      consent: true,
      answers: intake.answers(p,d),
      client: user.id,
      name: user.name,
      age: +d.age,
      city: optional(d.city),
      concern:
        d.discuss === 'on'
          ? 'Discuss directly with therapist'
          : text(d.concern, 1500),
      history: optional(d.history, 1500),
      consentAt: new Date(),
      consentVersion: 'intake-v2',
      tags: '',
      status: 'active',
    })
  } else record.status = 'active'
  const { duration, buffer } = p.hours
  p.sessions.push({
    emailUpdates: d.emailUpdates === 'on',
    client: user.id,
    name: user.name,
    service: d.service,
    fee: owner.fee,
    time: +d.time,
    duration,
    buffer,
    status: 'reserved',
    holdUntil: Math.min(
      +d.time,
      Date.now() + billing.config.holdMinutes * 60000,
    ),
  })
  await p.save()
  res.json({ id: p.sessions.at(-1).id })
})

router.post('/client', async ({ user, body: d }, res) => {
  const p = await own(user),
    c = p.clients.find((c) => c.client === d.client)
  check(c, 'Unknown client', 404)
  check(
    ['active', 'archived'].includes(d.status) &&
      typeof d.tags === 'string' &&
      d.tags.length <= 150,
  )
  if (d.status === 'active' && !activeClient(p, c)) {
    check(
      p.sessions.some((s) => s.client === c.client && !expired(s)),
      'Client needs a new reservation.',
    )
    await capacity(p)
  }
  c.status = d.status
  c.tags = d.tags
  await p.save()
  res.json({})
})
require('./services/appointments').register(router,{own,Practice,check,text,notices})
function cancel(p,s){
  const pay=s.payment && p.payments.find(x=>x.order===s.payment&&x.client===s.client&&x.status==='paid')
  if(pay && !s.creditReturned && pay.left<pay.units){
    pay.left++
    pay.expiry=new Date(Math.max(Number(pay.expiry)||0,Date.now()+billing.config.validDays*86400000))
    s.creditReturned=true
    notices.notify(p,s,'One session credit returned')
  }
  s.status='cancelled'
  s.meeting=undefined
  notices.outcome(p,s)
  openings(p)
}
router.post('/change-session',async ({user,body},res)=>{
  check(user.role==='client','Clients only',403)
  const id=text(body.id)
  const p=await Practice.findOne({'sessions._id':id})
  const s=p?.sessions.id(id)
  check(s && s.client===user.id && s.status==='confirmed' && s.time>Date.now() && s.time===body.original,'Appointment unavailable. Refresh your appointments.',409)
  if(body.action==='cancel') cancel(p,s)
  else {
    check(await User.exists({...published,_id:p._id}),'Practice unavailable')
    const times=p.hours?.duration===s.duration ? slots(p) : []
    if(body.action==='options') return res.json({times})
    check(body.action==='move' && times.includes(body.time),'Choose another available time.',409)
    const payment=p.payments.find(x=>x.order===s.payment)
    check(!payment || payment.units===1 || payment.expiry>body.time,'Choose a date before package expiry')
    p.events=p.events.filter(e=>e.session!==s.id || e.due<=Date.now())
    s.time=body.time
    s.buffer=p.hours.buffer
    s.meeting=undefined
    notices.notify(p,s,'Appointment rescheduled')
    if(s.time-Date.now()>86400000) notices.notify(p,s,'Session in 24 hours',s.time-86400000)
    openings(p)
  }
  await p.save()
  res.json({credit:!!s.creditReturned})
})
router.post('/outcome', async ({ user, body: d }, res) => {
  const p = await own(user),
    s = p.sessions.id(text(d.id))
  check(
    s &&
      s.status === 'confirmed' &&
      ['cancelled', 'completed', 'no-show'].includes(d.status),
    'Invalid appointment',
  )
  check(
    d.status === 'cancelled' || s.time <= Date.now(),
    'Session has not started yet',
  )
  if(d.status==='cancelled'){ cancel(p,s); await p.save(); return res.json({}) }
  s.status = d.status
  s.meeting = undefined
  notices.outcome(p, s)
  openings(p)
  await p.save()
  res.json({})
})
router.post('/checkout', async (req, res) => {
  const { user, body: d } = req
  check(user.role === 'client', 'Client only', 403)
  const p = await Practice.findOne({ 'sessions._id': text(d.id) })
  const s = p?.sessions.id(d.id)
  check(
    s &&
      s.client === user.id &&
      ['reserved', 'confirmed'].includes(s.status) &&
      !expired(s) &&
      s.time > Date.now() &&
      !s.payment,
    'Unavailable appointment',
    403,
  )
  check(
    await billing.available(p, s),
    'Availability changed. Choose another appointment.',
    409,
  )
  const units = +d.units
  if (d.credit) {
    const credit = p.payments.id(text(d.credit))
    check(
      credit &&
        credit.client === user.id &&
        credit.status === 'paid' &&
        credit.left > 0 &&
        credit.expiry > Date.now() &&
        credit.expiry > s.time &&
        credit.rate === s.fee,
      'Credit expired or unavailable',
    )
    credit.left--
    billing.confirm(p, s, credit.order)
    await p.save()
    return res.json({ paid: true })
  }
  check(billing.config.sizes.includes(units))
  let pay = p.payments.find((x) => x.session === s.id && x.status === 'pending')
  const simulate = req.app.locals.academicRelease && d.simulate === true
  if (simulate && pay) {
    // A late provider capture goes to review, never into the simulated receipt.
    pay.status = 'cancelled'
    pay = null
  }
  if (!pay) {
    const amount = s.fee * units * 100,
      platformFee = Math.round((amount * billing.config.feePercent) / 100)
    const simulation = !!req.app.locals.demo || !!simulate
    const order = await billing.order(amount, simulation)
    p.payments.push({
      client: user.id,
      session: s.id,
      order,
      status: 'pending',
      amount,
      rate: s.fee,
      units,
      platformFee,
      net: amount - platformFee,
      simulation,
    })
    pay = p.payments.at(-1)
    if (simulation) {
      await billing.settle(p, pay, order)
      check(
        pay.status === 'paid',
        'Reservation expired. Please book again.',
        409,
      )
    } else check(!expired(s), 'Reservation expired. Please book again.', 409)
    await p.save()
  }
  res.json({
    paid: pay.status === 'paid',
    order_id: pay.order,
    key: pay.simulation ? undefined : process.env.RAZORPAY_KEY_ID,
    amount: pay.amount,
    currency: billing.config.currency,
  })
})
router.post('/release', async ({ user, body }, res) => {
  const p = await Practice.findOne({ 'sessions._id': text(body.id) })
  const s = p?.sessions.id(body.id)
  check(
    user.role === 'client' &&
      s?.client === user.id &&
      s.status === 'reserved' &&
      !s.payment,
    'Reservation unavailable',
    403,
  )
  s.status = 'cancelled'
  notices.outcome(p,s)
  for (const pay of p.payments)
    if (pay.session === s.id && pay.status === 'pending')
      pay.status = 'cancelled'
  openings(p)
  await p.save()
  res.json({})
})
router.get('/invoice/:id', async ({ user, params }, res) => {
  const p = await Practice.findOne({ 'payments._id': params.id })
  const pay = p?.payments.id(params.id)
  check(
    pay &&
      pay.status === 'paid' &&
      (user.id === p.id || user.id === pay.client),
    'Invoice unavailable',
    403,
  )
  // Reissue older test receipts in the new layout without overwriting stored PDFs.
  const file = pay.invoiceVersion === 2 && pay.invoicePDF
    ? Buffer.from(pay.invoicePDF, 'base64')
    : await billing.invoice(
        pay,
        (await User.findById(p.id)).name,
        p.sessions.id(pay.session)?.name || 'Former client',
        p.sessions.id(pay.session),
      )
  res
    .set(
      'Content-Disposition',
      'attachment; filename="Unfazed-' + pay.id + '.pdf"',
    )
    .type('application/pdf')
    .send(file)
})
router.post('/notes', async ({ user, body: d }, res) => {
  const p = await own(user),
    s = p.sessions.id(text(d.id))
  check(
    s &&
      s.status !== 'reserved' &&
      ['private', 'shared'].includes(d.type) &&
      ['Freeform', 'SOAP', 'DAP'].includes(d.format),
    'Invalid note',
  )
  if (d.format !== 'Freeform')
    check(
      await canAccess(user.id, 'templates'),
      'Upgrade your plan for structured templates.',
      403,
    )
  s.notes.push({
    body: text(d.body, 8000),
    type: d.type,
    format: d.format,
    created: new Date(),
  })
  await p.save()
  res.json({})
})
async function thread(req) {
  const d = req.method === 'GET' ? req.query : req.body
  const owner = await User.findOne({
    slug: text(d.slug),
    ...(req.scope ? { space: req.scope } : {}),
    role: 'therapist',
    isActive: true,
  })
  const p = owner && (await Practice.findById(owner.id))
  const client = req.user.role === 'client' ? req.user.id : text(d.client)
  check(
    p &&
      (req.user.id === client || req.user.id === p.id) &&
      p.clients.some((c) => c.client === client),
    'Conversation unavailable',
    403,
  )
  return { p, client }
}
router.get('/chat', async (req, res) => {
  const { p, client } = await thread(req)
  res.json(p.messages.filter((m) => m.client === client))
})
router.post('/read', async (req, res) => {
  const { p, client } = await thread(req)
  // Older clients omit ids. New clients acknowledge only messages already displayed.
  const ids = req.body.ids
  check(ids === undefined || Array.isArray(ids), 'Invalid message list')
  const seen = ids && new Set(ids)
  const unread = p.messages.filter(
    (m) => m.client === client && m.from !== req.user.role && !m.readAt &&
      (!seen || seen.has(m.id)),
  )
  if (unread.length) {
    for (const m of unread) m.readAt = new Date()
    await p.save()
    req.app.locals.changed?.(p.id, client)
  }
  res.json({})
})
router.post('/typing', async (req, res) => {
  const { p, client } = await thread(req)
  req.app.locals.typing?.(
    req.user.id === p.id ? client : p.id,
    req.body.slug,
    client,
  )
  res.json({})
})
router.post('/chat', async (req, res) => {
  const { p, client } = await thread(req)
  p.messages.push({
    client,
    from: req.user.role,
    body: text(req.body.body, 1500),
    sent: new Date(),
  })
  await p.save()
  req.app.locals.changed?.(p.id, client)
  res.json({})
})
function activeClient(p, c) {
  return (
    c.status === 'active' &&
    p.sessions.some((s) => s.client === c.client && !expired(s))
  )
}
async function capacity(p) {
  check(
    await canAccess(
      p.id,
      'clients',
      p.clients.filter((c) => activeClient(p, c)).length,
    ),
    'Active client limit reached. Practice owner can upgrade.',
    403,
  )
}
router.post('/plan', async (req, res) => {
  const { demo, academicRelease } = req.app.locals
  check(req.user.role === 'therapist' && (demo || academicRelease),
    'Plan changes unavailable', 403)
  const plan = text(req.body.plan)
  if (academicRelease) {
    check(plan === 'Practice' && req.body.confirmSimulation === true,
      'Please confirm the simulated Practice upgrade.', 400)
    check(!req.user.plan || ['Starter', 'Practice'].includes(req.user.plan),
      'Plan change unavailable', 403)
  }
  check(await Tier.exists({ name: plan }))
  req.user.plan = plan
  await req.user.save()
  res.json({})
})
router.get('/analytics', async ({ user }, res) => {
  check(
    user.role === 'therapist' && (await canAccess(user.id, 'analytics')),
    'Upgrade your plan for practice analytics.',
    403,
  )
  const [result] = await Practice.aggregate([
    { $match: { _id: user._id } },
    {
      $facet: {
        revenue: [
          { $unwind: '$payments' },
          { $match: { 'payments.status': 'paid' } },
          {
            $group: {
              _id: {
                $dateToString: {
                  format: '%Y-%m',
                  date: '$payments.paidAt',
                  timezone: '+05:30',
                },
              },
              total: { $sum: { $divide: ['$payments.amount', 100] } },
            },
          },
          { $sort: { _id: 1 } },
        ],
        active: [
          { $unwind: '$clients' },
          { $match: { 'clients.status': 'active' } },
          {
            $match: {
              $expr: {
                $gt: [
                  {
                    $size: {
                      $filter: {
                        input: '$sessions',
                        as: 's',
                        cond: {
                          $and: [
                            { $eq: ['$$s.client', '$clients.client'] },
                            {
                              $or: [
                                { $ne: ['$$s.status', 'reserved'] },
                                { $gt: ['$$s.holdUntil', Date.now()] },
                              ],
                            },
                          ],
                        },
                      },
                    },
                  },
                  0,
                ],
              },
            },
          },
          { $count: 'n' },
        ],
        attendance: [
          { $unwind: '$sessions' },
          { $match: { 'sessions.status': { $in: ['completed', 'no-show'] } } },
          {
            $group: {
              _id: null,
              rate: {
                $avg: {
                  $cond: [{ $eq: ['$sessions.status', 'no-show'] }, 100, 0],
                },
              },
            },
          },
        ],
      },
    },
  ])
  res.json({
    revenue: result?.revenue || [],
    active: result?.active[0]?.n || 0,
    noShow: result?.attendance[0]?.rate ?? null,
    demo: !!res.app.locals.demo,
  })
})
module.exports = { openings, router, Practice, User, check, text }
