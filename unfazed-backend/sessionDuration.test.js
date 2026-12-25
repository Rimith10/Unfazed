const test = require('node:test')
const assert = require('node:assert/strict')
const request = require('supertest')
const jwt = require('jsonwebtoken')
const { start } = require('./sandbox')

test('Hosted clients and therapists can reopen the site for 24 hours', async t => {
  const { app, close } = await start()
  t.after(close)
  app.locals.demo = false
  app.locals.academicRelease = true
  const User = require('./src/models/therapist')
  const password = require('crypto').randomUUID()
  const password_hash = await require('bcryptjs').hash(password, 10)
  const hour = 3600
  const agent = () => request.agent(app)
    .set('Origin', process.env.FRONTEND_URL).set('X-Unfazed', '1')
  for (const role of ['client', 'therapist']) {
    const email = role + '@example.test'
    await User.create({ email, name: 'Example User', role, slug: 'sample-' + role,
      password_hash, isEmailVerified: true })
    const browser = agent()
    const result = await browser.post('/api/auth/login').send({email, password}).expect(200)
    const header = result.headers['set-cookie'].find(v => v.startsWith('unfazed_token='))
    assert.match(header, /Max-Age=86400;/)
    assert.match(header, /HttpOnly/)
    const cookie = header.split(';')[0]
    const token = cookie.slice(cookie.indexOf('=') + 1)
    const { iat, exp } = jwt.verify(token, process.env.JWT_SECRET)
    assert.equal(exp - iat, 24 * hour)
    const clock = t.mock.method(Date, 'now', () => (iat + 3 * hour) * 1000)
    try {
      const reopen = () => agent().get('/api/auth/me').set('Cookie', cookie)
      await reopen().expect(200)
      clock.mock.mockImplementation(() => (exp - 1) * 1000)
      await reopen().expect(200)
      clock.mock.mockImplementation(() => exp * 1000)
      await reopen().expect(401)
    } finally {
      clock.mock.restore()
    }
    await browser.post('/api/auth/logout').send({}).expect(200)
    await browser.get('/api/auth/me').expect(401)
  }
})
