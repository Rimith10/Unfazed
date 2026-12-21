const test = require('node:test')
const assert = require('node:assert/strict')
const request = require('supertest')
const { launch } = require('./beta')
const { store } = require('./feedback-store')
const { binaryOptions } = require('./sandbox')
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const temp = fs.mkdtempDisposableSync(
  path.join(os.tmpdir(), 'unfazed-feedback-'),
)
test('Anonymous hosted beta API and durable private feedback', async (t) => {
  const origin = 'https://beta.example.test'
  const folder = temp.path
  let instance = await launch({ origin, folder, port: 0 })
  t.after(async () => {
    if (instance) await instance.stop()
    temp.remove()
  })
  const { app } = instance
  const post = (url, data, cookie = '') =>
    request(app)
      .post('/api/' + url)
      .set('Origin', origin)
      .set('X-Unfazed', '1')
      .set('Cookie', cookie)
      .send(data)
  const get = (url, cookie = '') =>
    request(app)
      .get('/api/' + url)
      .set('Cookie', cookie)
  const cookie = (r, name) => {
    const v = r.headers['set-cookie'].find((x) => x.startsWith(name + '='))
    assert(
      v.includes('HttpOnly') &&
        v.includes('Secure') &&
        v.includes('SameSite=Lax'),
    )
    return v.split(';')[0]
  }
  await get('health').expect(200)
  assert.equal((await get('mode')).body.beta, true)
  await get('profiles').expect(403)
  await get('desk').expect(403)
  await request(app)
    .post('/api/demo')
    .set('Origin', 'https://other.example.test')
    .send({})
    .expect(403)
  const sessions = []
  for (let i = 0; i < 2; i++) {
    const space = cookie(await get('mode').expect(200), 'beta_space')
    assert.equal((await get('mode', space)).headers['set-cookie'], undefined)
    await get('desk', space).expect(401)
    const token = cookie(
      await post('demo', { role: 'therapist' }, space).expect(200),
      'unfazed_token',
    )
    sessions.push({ space, token, both: space + '; ' + token })
  }
  const [a, b] = sessions
  await post('invite', {}, a.both).expect(404)
  assert.notEqual(a.space, b.space)
  const { User, Practice } = require('./src/practice')
  assert.equal(
    await User.countDocuments({ betaExpiresAt: { $gt: new Date() } }),
    10,
  )
  assert.equal(
    await Practice.countDocuments({ betaExpiresAt: { $gt: new Date() } }),
    8,
  )
  for (const model of [User, Practice])
    assert(
      (await model.collection.indexes()).some(
        (i) => i.key.betaExpiresAt && i.expireAfterSeconds === 0,
      ),
    )
  const expired =
    'beta_space=' +
    require('jsonwebtoken').sign(
      { space: 'a'.repeat(64) },
      process.env.JWT_SECRET,
      { audience: 'public-beta-space', expiresIn: -1 },
    )
  await get('desk', expired + '; ' + a.token).expect(403)
  const renewed = cookie(await get('mode', expired), 'beta_space')
  await get('desk', renewed + '; ' + a.token).expect(401)
  const mine = (await get('auth/me', a.both).expect(200)).body.therapist
  assert.equal((await get('profiles', a.both)).body.length, 4)
  assert.equal((await get('profiles?language=English', a.both)).body.length, 3)
  assert(!mine.profile.space && !mine.profile.password_hash)
  await get('desk', b.space + '; ' + a.token).expect(401)
  await post('demo', { role: 'admin' }, a.space).expect(400)
  for (const route of ['delete', 'login', 'register', 'send-otp', 'verify-otp'])
    await post('auth/' + route, {}, a.space).expect(403)
  assert.equal((await get('profiles?slug=' + mine.slug, b.both)).body.length, 0)
  const client = async (session) =>
    session.space +
    '; ' +
    cookie(
      await post('demo', { role: 'client' }, session.space).expect(200),
      'unfazed_token',
    )
  const ca = await client(a),
    cb = await client(b)
  const profile = (await get('profiles?slug=' + mine.slug, ca)).body[0]
  const booking = {
    slug: mine.slug,
    time: profile.times[0],
    service: profile.services[0],
  }
  await post('book', booking, cb).expect(404)
  const { id } = (await post('book', booking, ca).expect(200)).body
  await post('checkout', { id, units: 1 }, cb).expect(403)
  await post('checkout', { id, units: 1 }, ca).expect(200)
  const row = (await get('desk', ca)).body[0]
  const invoice = 'invoice/' + row.payments[0]._id
  await get(invoice, ca).expect(200)
  await get(invoice, cb).expect(403)
  await get('chat?slug=' + mine.slug, cb).expect(403)
  await post('chat', { slug: mine.slug, body: 'Other workspace' }, cb).expect(
    403,
  )
  assert(
    !(await get('desk', cb)).body.some((r) =>
      r.sessions.some((s) => s._id === id),
    ),
  )
  const grant = (await post('socket-ticket', {}, a.both).expect(200)).body
    .ticket
  await get('desk', a.space + '; unfazed_token=' + grant).expect(401)
  const entry = {
    rating: 5,
    category: 'Bug report',
    description: 'Example only',
    page: origin + '/dashboard?client=private#section',
  }
  await post('feedback', { ...entry, rating: 6 }, a.both).expect(400)
  await post(
    'feedback',
    { ...entry, page: 'https://other.example.test/' },
    a.both,
  ).expect(400)
  await post(
    'feedback',
    { ...entry, description: 'tester@example.test' },
    a.both,
  ).expect(400)
  await post('feedback', entry, a.both).expect(201)
  await post(
    'feedback',
    { ...entry, page: origin + '/sample-private-name' },
    a.both,
  ).expect(201)
  await post('feedback', entry, a.both).expect(201)
  await post('feedback', entry, a.both).expect(429)
  await post('feedback', { ...entry, rating: 0 }, b.both).expect(400)
  await get('feedback', a.both).expect(404)
  await get('feedback/export', b.both).expect(404)
  const current = Math.floor(Date.now() / 900000)
  for (const bucket of [current, current + 1])
    await User.db
      .collection('beta_creation_budgets')
      .updateOne({ _id: bucket }, { $set: { count: 100 } }, { upsert: true })
  await get('profiles', renewed).expect(429)
  await get('profiles', ca).expect(200)
  for (let i = 0; i < 16; i++) await get('mode').expect(200)
  await get('mode').expect(429)
  await get('mode', a.space).expect(200)
  // Only this disposable local mongod is used for accelerated cleanup.
  assert.equal(User.db.name, 'unfazed_test')
  await User.db.db.admin().command({ setParameter: 1, ttlMonitorSleepSecs: 1 })
  const past = new Date(0)
  await Promise.all(
    [User, Practice].map((m) =>
      m.collection.updateMany({}, { $set: { betaExpiresAt: past } }),
    ),
  )
  for (
    let i = 0;
    i < 280 &&
    ((await User.countDocuments()) || (await Practice.countDocuments()));
    i++
  )
    await new Promise((resolve) => setTimeout(resolve, 250))
  assert.equal(await User.countDocuments(), 0)
  assert.equal(await Practice.countDocuments(), 0)
  const reader = await store(binaryOptions(), folder, true)
  const rows = await reader.Feedback.find().lean()
  assert.equal(rows.length, 3)
  assert(
    rows.every((r) =>
      [origin + '/dashboard', origin + '/profile'].includes(r.page),
    ),
  )
  await reader.close()
  for (let restart = 0; restart < 2; restart++) {
    await instance.stop()
    instance = null
    instance = await launch({ origin, folder, port: 0 })
    assert.equal(await instance.app.locals.feedback.countDocuments(), 3)
    assert.equal(await require('./src/practice').User.countDocuments(), 0)
  }
})
