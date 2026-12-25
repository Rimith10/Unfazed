const test = require('node:test')
const assert = require('node:assert/strict')
const request = require('supertest')
const bcrypt = require('bcryptjs')
test('Reschedule, protect access and return one credit', async (t) => {
  const mail = require.resolve('./src/services/emailService')
  require(mail)
  const inbox = []
  t.mock.method(require.cache[mail], 'exports', async (msg) => inbox.push(msg))
  const { app, close } = await require('./sandbox').start()
  t.after(close)
  app.locals.academicRelease = true
  app.locals.demo = false
  const { User, Practice } = require('./src/practice')
  const { slots, parse } = require('./src/schedule')
  const password = require('node:crypto').randomUUID()
  const password_hash = await bcrypt.hash(password, 10)
  const agents = []
  const people = []
  for (const slug of ['owner', 'client', 'guest', 'other']) {
    const role = ['owner', 'other'].includes(slug) ? 'therapist' : 'client'
    const email = slug + '@example.test'
    people.push(
      await User.create({
        name: slug,
        slug,
        email,
        role,
        password_hash,
        isActive: true,
        isEmailVerified: true,
        isProfileComplete: true,
        services: ['Support'],
        fee: 500,
      }),
    )
    const a = request
      .agent(app)
      .set('Origin', process.env.FRONTEND_URL)
      .set('X-Unfazed', '1')
    await a.post('/api/auth/login').send({ email, password }).expect(200)
    agents.push(a)
  }
  const [owner, c, guest, other] = agents
  const hours = parse(
    {
      days: '1,2,3,4,5,6,7',
      start: '09:00',
      end: '14:00',
      duration: 30,
      buffer: 10,
    },
    assert,
  )
  const p = new Practice({ _id: people[0]._id, hours })
  p.sessions.push({
    name: 'Client',
    client: people[1].id,
    service: 'Support',
    status: 'reserved',
    fee: 500,
    duration: 30,
    buffer: 10,
    time: slots(p)[3],
    holdUntil: Date.now() + 900000,
  })
  const id = p.sessions[0].id
  p.payments.push({
    client: people[1].id,
    session: id,
    order: 'test-pending',
    status: 'pending',
    units: 1,
    amount: 50000,
  })
  await p.save()
  const link = 'https://meet.google.com/abc-defg-hij'
  const post = (a, path, data) => a.post('/api/' + path).send({ id, ...data })
  await post(owner, 'meeting', { link }).expect(409)
  await post(c, 'checkout', { units: 1, simulate: true }).expect(200)
  await post(c, 'checkout', { units: 1, simulate: true }).expect(403)
  await post(c, 'favourite', { slug: 'owner', save: true }).expect(200)
  const original = p.sessions[0].time
  await post(guest, 'change-session', { original, action: 'options' }).expect(
    409,
  )
  const {
    body: { times },
  } = await post(c, 'change-session', { original, action: 'options' }).expect(
    200,
  )
  assert.ok(times.length)
  await post(c, 'change-session', {
    original,
    time: times[0],
    action: 'move',
  }).expect(200)
  await post(c, 'change-session', { original, action: 'cancel' }).expect(409)
  const cancel = () =>
    post(c, 'change-session', { original: times[0], action: 'cancel' })
  assert.equal((await cancel().expect(200)).body.credit, true)
  await cancel().expect(409)
  assert.equal((await c.get('/api/desk')).body[0].payments.at(-1).left, 1)
})
test('Split days respect breaks, buffers and overrides', () => {
  const { parse, slots } = require('./src/schedule')
  const d = {
    weekly: Array(7).fill(['09:00', '12:00']),
    extra: Array(7).fill([['13:00', '17:00']]),
    duration: 45,
    buffer: 15,
  }
  const hours = parse(d, assert)
  const times = slots({ hours, sessions: [] }).map((t) =>
    new Date(t + 330 * 60000).getUTCHours(),
  )
  assert.ok(times.includes(13) && times.includes(16) && !times.includes(12))
  assert.throws(() =>
    parse({ ...d, extra: Array(7).fill([['12:00', '16:00']]) }, assert),
  )
})
