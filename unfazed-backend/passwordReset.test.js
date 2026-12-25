const test = require('node:test')
const assert = require('node:assert/strict')
const request = require('supertest')
const bcrypt = require('bcryptjs')

test('Recovery codes are single-use and revoke prior sessions', async t => {
  const mail = require.resolve('./src/services/emailService')
  require(mail)
  const inbox = []
  t.mock.method(require.cache[mail], 'exports', async msg => inbox.push(msg))
  const { app, close } = await require('./sandbox').start()
  t.after(close)
  app.locals.academicRelease = true
  app.locals.demo = false
  const User = require('./src/models/therapist')
  const email = 'recovery@example.test'
  const password = 'old example password'
  await User.create({ email, role: 'client', name: 'Sample User', slug: 'sample-user',
    password_hash: await bcrypt.hash(password, 10), isEmailVerified: true })
  const agent = request.agent(app).set('Origin', process.env.FRONTEND_URL).set('X-Unfazed', '1')
  const post = (path, body) => agent.post('/api/auth/' + path).send(body)
  const signed = await post('login', { email, password, remember: true }).expect(200)
  const saved = signed.headers['set-cookie'].find(v => v.startsWith('unfazed_refresh=') && v.includes('Max-Age=')).split(';')[0]
  const unknown = await post('forgot-password', {email: 'unknown@example.test'}).expect(202)
  const sent = await post('forgot-password', {email}).expect(202)
  assert.deepEqual(sent.body, unknown.body)
  await post('forgot-password', {email}).expect(202)
  assert.equal(inbox.length, 1)
  const otp = inbox[0].text.match(/\d{6}/)[0]
  const next = { email, otp, password: 'new example password' }
  await post('reset-password', {...next, otp: otp === '000000' ? '111111' : '000000'}).expect(400)
  await post('reset-password', {...next, password: 'short'}).expect(400)
  await post('reset-password', next).expect(200)
  await post('reset-password', next).expect(400)
  await agent.get('/api/auth/me').expect(401)
  await request(app).get('/api/auth/me').set('Cookie', saved).expect(401)
  await post('login', {email, password}).expect(401)
  await post('login', next).expect(200)
  await agent.get('/api/auth/me').expect(200)
})
