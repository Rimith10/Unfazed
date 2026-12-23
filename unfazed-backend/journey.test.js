const test = require('node:test'),
  assert = require('node:assert/strict'),
  request = require('supertest')
const { start, seed } = require('./sandbox')
test('IST same-day cutoff, future slots and closed days', () => {
  const { Settings, DateTime } = require('luxon')
  const { slots } = require('./src/schedule')
  const now = DateTime.fromISO('2026-12-21T10:30:00', { zone: 'Asia/Kolkata' })
  const previous = Settings.now
  Settings.now = () => now.toMillis()
  try {
    const hours = {
      days: [1, 2, 3, 4, 5, 6, 7],
      start: 600,
      end: 720,
      duration: 30,
      buffer: 0,
      blocked: [],
      exceptions: { '2026-12-22': 'closed' },
    }
    const list = slots({ hours, sessions: [] })
    assert.equal(list[0], now.plus({ minutes: 30 }).toMillis())
    assert.equal(list[2], now.plus({ days: 2, minutes: -30 }).toMillis())
    assert.deepEqual(slots({ sessions: [] }), [])
  } finally {
    Settings.now = previous
  }
})
test('Unfazed journey', async (t) => {
  const { app, close } = await start(process.argv.includes('--mongo'))
  t.after(close)
  const agent = () =>
    request
      .agent(app)
      .set('Origin', process.env.FRONTEND_URL)
      .set('X-Unfazed', '1')
  const a = agent(),
    auth = '/api/auth/',
    post = (path, d) => a.post(auth + path).send(d)
  const d = {
    name: 'Dashboard',
    role: 'therapist',
    email: 'test@example.test',
    password: require('crypto').randomUUID(),
  }
  await a.get(auth + 'me').expect(401)
  await request(app)
    .post(auth + 'register')
    .send(d)
    .expect(403)
  await post('register', { ...d, password: 'short' }).expect(400)
  const otp = (await post('register', d).expect(200)).body.demoCode
  await post('register', d).expect(409)
  await post('send-otp', {}).expect(429)
  await agent()
    .post(auth + 'verify-otp')
    .send({ otp })
    .expect(401)
  await post('verify-otp', { otp }).expect(200)
  await post('verify-otp', { otp }).expect(401)
  await post('login', d).expect(200)
  const me = (await a.get(auth + 'me').expect(200)).body.therapist
  assert.equal(me.slug, 'profile-dashboard')
  assert(!me.profile.password_hash)
  await a
    .post('/api/profile')
    .send({
      languages: 'English',
      qualification: 'Demo',
      specializations: 'Stress',
      services: 'Support',
      fee: 500,
      bio: 'Demo',
    })
    .expect(200)
  await seed()
  await seed()
  assert.match(
    await require('./src/utils/generateSlug')('Dashboard'),
    /^profile-dashboard-[a-z0-9]+$/,
  )
  await a.get('/api/profiles?when=Never').expect(400)
  await a.get('/api/profiles?tz=invalid').expect(400)
  await a.post('/api/profile').send({ fee: true }).expect(400)
  await a.post('/api/hours').send({ overrides: {} }).expect(400)
  await a.post('/api/hours').send([]).expect(400)
  for (const [q, n] of [
    ['', 6],
    ['language=English', 5],
    ['fee=1', 1],
    ['fee=2', 2],
    ['fee=3', 2],
    ['fee=4&language=English', 0],
  ])
    assert.equal(
      (await a.get('/api/profiles?' + q).expect(200)).body.length,
      n,
      q,
    )
  const hours = {
    days: '1,2,3,4,5,6,7',
    start: '09:00',
    end: '14:00',
    buffer: 10,
    duration: 30,
  }

  const c = agent(),
    client = {
      ...d,
      name: 'Demo Client',
      email: 'client@example.test',
      role: 'client',
    }
  const code = (await c.post(auth + 'register').send(client)).body.demoCode
  await c
    .post(auth + 'verify-otp')
    .send({ otp: code })
    .expect(200)
  await c
    .post(auth + 'login')
    .send(client)
    .expect(200)
  await c.post('/api/hours').send(hours).expect(403)
  await c.post('/api/waitlist').send({ slug: me.slug }).expect(200)
  await a
    .post('/api/questions')
    .send({ questions: ['Preferred name'] })
    .expect(200)
  await a.post('/api/hours').send(hours).expect(200)
  assert(
    (await c.get('/api/desk')).body[0].events.some((e) =>
      e.title.includes('opened'),
    ),
  )
  await a
    .post('/api/hours')
    .send({ ...hours, end: '08:00' })
    .expect(400)
  const profile = async () =>
    (await c.get('/api/profiles?slug=' + me.slug)).body[0]
  const first = (await profile()).times[0]
  await a.post('/api/block').send({ time: first }).expect(200)
  const time = (await profile()).times[0]
  assert(time > first && (time - first) % (40 * 60000) === 0)
  assert.equal(
    (
      await a.get(
        '/api/profiles?language=English&fee=2&when=Tomorrow&tz=Asia%2FKolkata',
      )
    ).body.some((x) => x.slug === me.slug),
    true,
  )
  const booking = {
    answer0: 'Alex',
    age: 31,
    city: 'Demo',
    concern: 'Fictional',
    history: 'None',
    consent: 'on',
    time,
    slug: me.slug,
    service: 'Support',
  }
  await c
    .post('/api/book')
    .send({ ...booking, consent: '' })
    .expect(400)
  for (const invalid of [
    { age: 17 },
    { age: 121 },
    { concern: '  ' },
    { time: Date.now() - 60000 },
    { service: 'Unavailable' },
  ]) {
    const r = await c.post('/api/book').send({ ...booking, ...invalid })
    assert([400, 409, 404].includes(r.status))
  }
  delete booking.history
  delete booking.city
  const book = () => c.post('/api/book').send(booking)
  assert.deepEqual(
    (await Promise.all([book(), book()])).map((r) => r.status).sort(),
    [200, 409],
  )
  assert(!(await profile()).times.includes(time))
  assert.equal((await c.get('/api/desk')).body[0].sessions.length, 1)
  const desk = async () => (await c.get('/api/desk').expect(200)).body[0]
  const id = (await desk()).sessions[0]._id
  await c.post('/api/checkout').send({ id, units: 3 }).expect(200)
  const pay = (await desk()).payments[0]
  assert.equal(pay.left, 2)
  await c
    .get('/api/invoice/' + pay._id)
    .expect('Content-Type', /pdf/)
    .expect(200)
  for (const type of ['private', 'shared'])
    await a
      .post('/api/notes')
      .send({ id, type, format: 'Freeform', body: type + '-example' })
      .expect(200)
  await c.post('/api/notes').send({ id }).expect(403)
  assert(!JSON.stringify(await desk()).includes('private-example'))
  assert(JSON.stringify(await desk()).includes('shared-example'))
  await c
    .post('/api/chat')
    .send({ slug: me.slug, body: 'Demo message' })
    .expect(200)
  const messages = (
    await a.get(
      '/api/chat?slug=' +
        me.slug +
        '&client=' +
        (await desk()).sessions[0].client,
    )
  ).body
  assert.equal(messages[0].body, 'Demo message')
  await c.post('/api/chat').send({ slug: me.slug, body: 'Later message' }).expect(200)
  await a
    .post('/api/read')
    .send({ slug: me.slug, client: messages[0].client, ids: [messages[0]._id] })
    .expect(200)
  const receipts = (await c.get('/api/chat?slug=' + me.slug)).body
  assert(receipts[0].readAt)
  assert(!receipts[1].readAt)
  assert.equal(
    (await a.get('/api/desk')).body[0].clients[0].answers[0].value,
    'Alex',
  )
  assert.equal((await desk()).clients.length, 0)
  assert(!JSON.stringify(messages).includes('private-example'))
  await a.get('/api/analytics').expect(403)
  await a
    .post('/api/notes')
    .send({ id, type: 'private', format: 'SOAP', body: 'Test' })
    .expect(403)
  await a.post('/api/plan').send({ plan: 'Practice' }).expect(200)
  const stats = (await a.get('/api/analytics').expect(200)).body
  assert.equal(stats.active, 1)
  assert.equal(stats.revenue[0].total, 1500)
  // Cross-account access, including invoice and messages.
  const { Practice, User } = require('./src/practice')
  const other = await User.create({
    ...client,
    email: 'outside@example.test',
    slug: 'outside',
    password_hash: await require('bcryptjs').hash(client.password, 10),
    isEmailVerified: true,
  })
  const outsider = agent()
  await outsider
    .post(auth + 'login')
    .send({ email: other.email, password: client.password })
    .expect(200)
  await outsider.get('/api/invoice/' + pay._id).expect(403)
  await outsider.get('/api/chat?slug=' + me.slug).expect(403)
  assert.deepEqual((await outsider.get('/api/desk')).body, [])
  assert.equal((await desk()).payments[0].invoicePDF, undefined)
  const saved = await Practice.findById(me.id)
  assert.equal(
    Buffer.from(saved.payments[0].invoicePDF, 'base64')
      .subarray(0, 4)
      .toString(),
    '%PDF',
  )
  const reserve = async (time) =>
    (
      await c
        .post('/api/book')
        .send({ ...booking, time })
        .expect(200)
    ).body.id
  const slot = (await profile()).times.at(-3)
  const abandoned = await reserve(slot)
  const holds = await Practice.findById(me.id)
  assert.equal(holds.sessions.id(abandoned).status, 'reserved')
  holds.sessions.id(abandoned).holdUntil = Date.now() - 1000
  await holds.save()
  assert((await profile()).times.includes(slot))
  await c.post('/api/checkout').send({ id: abandoned, units: 1 }).expect(403)
  const late = { session: abandoned, status: 'pending' }
  await require('./src/services/payments').settle(holds, late, 'late-test')
  assert.equal(late.status, 'review')
  const cancellable = await reserve(slot)
  await outsider.post('/api/release').send({ id: cancellable }).expect(403)
  await c.post('/api/release').send({ id: cancellable }).expect(200)
  await c.post('/api/checkout').send({ id: cancellable, units: 1 }).expect(403)
  assert.equal(
    (await a.get('/api/desk')).body[0].sessions.find(
      (x) => x._id === cancellable,
    ).status,
    'cancelled',
  )
  const redeemed = await reserve(slot)
  await c
    .post('/api/checkout')
    .send({ id: redeemed, credit: pay._id })
    .expect(200)
  assert.equal((await desk()).payments[0].left, 1)
  assert((await desk()).events.some((e) => e.title.includes('confirmed')))
  await a
    .post('/api/outcome')
    .send({ id: redeemed, status: 'completed' })
    .expect(400)
  await a
    .post('/api/outcome')
    .send({ id: redeemed, status: 'cancelled' })
    .expect(200)
  assert((await profile()).times.includes(slot))
  const uid = messages[0].client
  await a
    .post('/api/client')
    .send({ client: uid, status: 'archived', tags: 'Demo' })
    .expect(200)
  await a
    .post('/api/client')
    .send({ client: uid, status: 'active', tags: 'Demo' })
    .expect(200)
  await a
    .post('/api/notes')
    .send({ id, type: 'private', format: 'SOAP', body: 'Fictional template' })
    .expect(200)
  await c.post('/api/typing').send({ slug: me.slug }).expect(200)
  await outsider.post('/api/typing').send({ slug: me.slug }).expect(403)
  await outsider.post('/api/plan').send({ plan: 'Practice' }).expect(403)
  const later = (await profile()).times[0]
  const otherId = (
    await c
      .post('/api/book')
      .send({ ...booking, time: later })
      .expect(200)
  ).body.id
  const p = await Practice.findById(me.id)
  p.payments[0].expiry = new Date(0)
  p.payments.push({
    client: p.sessions[0].client,
    session: otherId,
    order: 'order_fictional',
    amount: 50000,
    units: 1,
    status: 'pending',
    simulation: false,
  })
  await p.save()
  await c
    .post('/api/checkout')
    .send({ id: otherId, credit: pay._id })
    .expect(400)
  const crypto = require('crypto')
  Object.assign(process.env, {
    RAZORPAY_KEY_ID: 'rzp_test_fixture',
    RAZORPAY_KEY_SECRET: crypto.randomUUID(),
    RAZORPAY_WEBHOOK_SECRET: crypto.randomUUID(),
  })
  const event = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_fixture',
          status: 'captured',
          order_id: 'order_fictional',
          amount: 50000,
          currency: 'INR',
        },
      },
    },
  })
  const signature = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(event)
    .digest('hex')
  const hook = (sig) =>
    request(app)
      .post('/api/webhook')
      .set('x-razorpay-signature', sig)
      .type('json')
      .send(event)
  await hook('bad').expect(403)
  await hook(signature).expect(204)
  await hook(signature).expect(204)
  assert.equal(
    (await desk()).payments.filter((x) => x.transaction === 'pay_fixture')
      .length,
    1,
  )
  assert.equal(
    (await desk()).events.filter((e) => e.title === 'Payment recorded · test')
      .length,
    1,
  )
  const { matches } = require('./src/schedule')
  const { DateTime } = require('luxon')
  const boundary = DateTime.now()
    .setZone('Asia/Kolkata')
    .startOf('day')
    .plus({ days: 1 })
    .toMillis()
  assert(matches([boundary], 'Tomorrow', 'Asia/Kolkata'))
  assert(matches([boundary - 1], 'Today', 'Asia/Kolkata'))
  const { canAccess } = require('./src/services/entitlements')
  assert.equal(await canAccess(me.id, 'clients', 100), false)
  const past = await Practice.findById(me.id)
  past.sessions.id(id).time = Date.now() - 7200000
  past.sessions.id(otherId).time = Date.now() - 10800000
  await past.save()
  await a.post('/api/outcome').send({ id, status: 'completed' }).expect(200)
  await a
    .post('/api/outcome')
    .send({ id: otherId, status: 'no-show' })
    .expect(200)
  assert.equal((await a.get('/api/analytics')).body.noShow, 50)
  assert((await desk()).events.some((e) => e.title.includes('Follow-up')))
  const tier = await require('./src/services/entitlements').Tier.findOne({
    name: 'Practice',
  })
  tier.clients = 1
  await tier.save()
  await outsider
    .post('/api/book')
    .send({ ...booking, time: (await profile()).times[0] })
    .expect(403)
  const second = agent()
  await second
    .post(auth + 'login')
    .send(client)
    .expect(200)
  await c
    .post(auth + 'delete')
    .send({ password: 'wrong', confirm: 'on' })
    .expect(403)
  await c
    .post(auth + 'delete')
    .send({ password: client.password, confirm: 'on', id: me.id })
    .expect(200)
  await second.get(auth + 'me').expect(401)
  await second
    .post(auth + 'login')
    .send(client)
    .expect(401)
  await a.get(auth + 'me').expect(200)
  await post('delete', { password: d.password, confirm: 'on' }).expect(200)
  await a.get(auth + 'me').expect(401)
  await post('login', d).expect(401)
})

