const test = require('node:test')
const assert = require('node:assert/strict')
const request = require('supertest')
const jwt = require('jsonwebtoken')
const { start } = require('./sandbox')

test('Hosted logins rotate credentials and expire after 3 or 30 days', async t => {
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
    const cookie = (result, key) => result.headers['set-cookie']
      .find(v => v.startsWith(key + '=') && v.includes('Max-Age='))
    const pair = line => line.split(';')[0]
    const decode = line => jwt.verify(pair(line).split('=')[1], process.env.JWT_SECRET)
    for (const remember of [false, true]) {
      const login = () => agent().post('/api/auth/login').send({email, password, remember}).expect(200)
      const result = await login()
      const access = cookie(result, 'unfazed_token')
      const refresh = cookie(result, 'unfazed_refresh')
      for (const line of [access, refresh]) assert.match(line, /HttpOnly/)
      const { iat, exp } = decode(refresh)
      assert.equal(exp - iat, (remember ? 30 : 3) * 86400)
      assert.equal(decode(access).exp - iat, hour)
      const reopen = header => agent().get('/api/auth/me').set('Cookie', pair(header))
      const clock = t.mock.method(Date, 'now', () => (iat + 3 * hour) * 1000)
      try {
        const result = await reopen(refresh).expect(200)
        const rotated = cookie(result, 'unfazed_refresh')
        assert.notEqual(pair(rotated), pair(refresh))
        assert.equal(decode(rotated).exp, exp)
        clock.mock.mockImplementation(() => (exp - 1) * 1000)
        await reopen(refresh).expect(401)
        const last = await reopen(rotated).expect(200)
        const latest = cookie(last, 'unfazed_refresh')
        assert.equal(decode(latest).exp, exp)
        clock.mock.mockImplementation(() => exp * 1000)
        await reopen(latest).expect(401)
      } finally {
        clock.mock.restore()
      }
      const second = await login()
      const token = cookie(second, 'unfazed_token')
      const saved = cookie(second, 'unfazed_refresh')
      await agent().post('/api/auth/logout').set('Cookie', pair(saved)).send({}).expect(200)
      await reopen(token).expect(401)
      await reopen(saved).expect(401)
    }
  }
})
