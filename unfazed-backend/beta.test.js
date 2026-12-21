const test = require('node:test')
const assert = require('node:assert/strict')
const request = require('supertest')
const { randomBytes, createHash } = require('node:crypto')
const { launch } = require('./beta')
const { store } = require('./feedback-store')
const { binaryOptions } = require('./sandbox')
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const temp = fs.mkdtempDisposableSync(
  path.join(os.tmpdir(), 'unfazed-feedback-'),
)
test('Restricted hosted beta API and durable private feedback', async (t) => {
  const origin = 'https://beta.example.test'
  const codes = [1, 2].map(() => randomBytes(24).toString('hex'))
  const invites = require('./src/beta').invitationHashes(
    codes
      .map((code) => createHash('sha256').update(code).digest('hex'))
      .join(','),
  )
  const folder = temp.path
  let instance = await launch({ origin, invites, folder, port: 0 })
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
  assert.equal((await get('mode')).body.restricted, true)
  await get('profiles').expect(403)
  await post('invite', { code: 'invalid' }).expect(403)
  await request(app)
    .post('/api/invite')
    .set('Origin', 'https://other.example.test')
    .send({})
    .expect(403)
  const sessions = []
  for (const code of codes) {
    const space = cookie(
      await post('invite', { code }).expect(200),
      'beta_space',
    )
    const token = cookie(
      await post('demo', { role: 'therapist' }, space).expect(200),
      'unfazed_token',
    )
    sessions.push({ space, token, both: space + '; ' + token })
  }
  const [a, b] = sessions
  const mine = (await get('auth/me', a.both).expect(200)).body.therapist
  assert.equal((await get('profiles', a.both)).body.length, 4)
  assert.equal((await get('profiles?language=English', a.both)).body.length, 3)
  assert(!mine.profile.space && !mine.profile.password_hash)
  await get('desk', b.space + '; ' + a.token).expect(401)
  await post('demo', { role: 'admin' }, a.space).expect(400)
  for (const route of ['delete', 'login', 'register', 'send-otp', 'verify-otp'])
    await post('auth/' + route, {}, a.space).expect(403)
  assert.equal((await get('profiles?slug=' + mine.slug, b.both)).body.length, 0)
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
    instance = await launch({ origin, invites, folder, port: 0 })
    assert.equal(await instance.app.locals.feedback.countDocuments(), 3)
    assert.equal(await require('./src/practice').User.countDocuments(), 0)
  }
})
