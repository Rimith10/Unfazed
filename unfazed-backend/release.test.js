const test = require('node:test')
const assert = require('node:assert/strict')
const { settings } = require('./release')
const env = {
  FRONTEND_URL: 'https://unfazed-serenity.vercel.app',
  JWT_SECRET: 'j'.repeat(64), OTP_SECRET: 'o'.repeat(64),
  BREVO_API_KEY: 'fixture', BREVO_SENDER_EMAIL: 'sender@example.test',
  RELEASE_DATA_URI: 'mongodb+srv://fixture:placeholder@fixture.mongodb.net/unfazed_release?retryWrites=true&w=majority',
  RAZORPAY_KEY_ID: 'rzp_test_fixture', RAZORPAY_KEY_SECRET: 'fixture', RAZORPAY_WEBHOOK_SECRET: 'fixture-webhook',
}
test('Release guard accepts only explicit dedicated academic configuration', () => {
  assert.equal(settings(env).uri, env.RELEASE_DATA_URI)
  for (const key of Object.keys(env).filter(k => !k.startsWith('RAZORPAY_'))) {
    assert.throws(() => settings({ ...env, [key]: undefined }))
  }
  for (const invalid of [
    { FRONTEND_URL: env.FRONTEND_URL + '/' },
    { JWT_SECRET: 'weak' }, { OTP_SECRET: env.JWT_SECRET },
    { RELEASE_DATA_URI: env.RELEASE_DATA_URI.replace('unfazed_release', 'unfazed_beta_test') },
    { RELEASE_DATA_URI: env.RELEASE_DATA_URI + '&tls=false' },
    { RAZORPAY_KEY_ID: 'rzp_live_fixture' },
    { RAZORPAY_KEY_SECRET: undefined },
  ]) assert.throws(() => settings({ ...env, ...invalid }))
})
test('Verification email uses HTTPS provider without SMTP', async (t) => {
  const saved = { BREVO_API_KEY: process.env.BREVO_API_KEY, BREVO_SENDER_EMAIL: process.env.BREVO_SENDER_EMAIL }
  t.after(() => { for (const [k,v] of Object.entries(saved)) v === undefined ? delete process.env[k] : process.env[k] = v })
  process.env.BREVO_API_KEY = 'fixture'
  process.env.BREVO_SENDER_EMAIL = 'sender@example.test'
  const send = require('./src/services/emailService')
  t.mock.method(global, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.brevo.com/v3/smtp/email')
    assert.equal(options.headers['api-key'], 'fixture')
    const body = JSON.parse(options.body)
    assert.equal(body.sender.email, 'sender@example.test')
    assert.equal(body.to[0].email, 'client@example.test')
    assert.equal(body.textContent, 'code')
    return { ok: true }
  })
  await send({ to: 'client@example.test', subject: 'Verify', text: 'code', html: '<p>code</p>' })
  global.fetch.mock.mockImplementation(async () => ({ ok: false }))
  await assert.rejects(send({ to: 'client@example.test', subject: 'Verify', text: 'code' }), /delivery failed/)
})
