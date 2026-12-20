const test = require('node:test'),
  assert = require('node:assert/strict'),
  request = require('supertest')
test('Delivery recovery, expiry, replacement, exhaustion and single use', async (t) => {
  const { app, close } = await require('./sandbox').start(
    process.argv.includes('--mongo'),
  )
  t.after(close)
  const OTP = require('./src/models/EmailOTP')
  const a = request
    .agent(app)
    .set('Origin', process.env.FRONTEND_URL)
    .set('X-Unfazed', '1')
  const post = (path, d) => a.post('/api/auth/' + path).send(d)
  const d = {
    name: 'Test OTP',
    email: 'otp@example.test',
    password: require('crypto').randomUUID(),
  }
  app.locals.failMail = true
  await post('register', d).expect(500)
  assert(!(await OTP.exists({ email: d.email })))
  app.locals.failMail = false
  const code = (await post('login', d).expect(200)).body.demoCode
  const record = await OTP.findOne({ email: d.email }).select('+otpHash')
  assert(record.otpHash !== code)
  const expire = () =>
    OTP.updateOne(
      { email: d.email },
      { $set: { expiresAt: new Date(0), lastSentAt: new Date(0) } },
    )
  const verify = (otp) => post('verify-otp', { otp })
  await expire()
  await verify(code).expect(400)
  const next = (await post('send-otp', {}).expect(200)).body.demoCode
  await verify(code === next ? '000000' : code).expect(400)
  for (let i = 0; i < 4; i++) await verify('000000').expect(i === 3 ? 429 : 400)
  await verify(next).expect(400)
  await expire()
  const last = (await post('send-otp', {}).expect(200)).body.demoCode
  const result = await Promise.all([verify(last), verify(last)])
  assert.equal(result.filter((r) => r.status === 200).length, 1)
})
