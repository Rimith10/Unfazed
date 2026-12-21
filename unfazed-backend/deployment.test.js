// Config-only checks. No environment file, network, or database required.
const test = require('node:test')
const crypto = require('node:crypto')
const assert = require('node:assert/strict')
const { settings } = require('./hosted')
const random = () => crypto.randomBytes(32).toString('hex')
const uri = (name, db) =>
  'mongodb+srv://' +
  name +
  ':' +
  random() +
  '@fixture.mongodb.net/' +
  db +
  '?retryWrites=true&w=majority'
const env = {
  FRONTEND_URL: 'https://beta.example.test',
  JWT_SECRET: random(),
  BETA_INVITE_HASHES: random(),
  BETA_DATA_URI: uri('practice', 'unfazed_beta_test'),
  BETA_FEEDBACK_URI: uri('feedback', 'unfazed_feedback_test'),
}
test('Dedicated Atlas configuration validates offline and fails closed', () => {
  assert.equal(settings(env).invites.size, 1)
  for (const key of Object.keys(env))
    assert.throws(() => settings({ ...env, [key]: undefined }))
  for (const invalid of [
    { FRONTEND_URL: 'http://example.test' },
    { FRONTEND_URL: 'https://example.test/extra' },
    { BETA_DATA_URI: uri('practice', 'unfazed') },
    { BETA_DATA_URI: env.BETA_FEEDBACK_URI },
    { BETA_FEEDBACK_URI: uri('practice', 'unfazed_feedback_test') },
    { BETA_DATA_URI: env.BETA_DATA_URI + '&tls=false' },
    { BETA_INVITE_HASHES: 'not-a-digest' },
    { BETA_DATA_URI: undefined, MONGO_URI: env.BETA_DATA_URI },
  ])
    assert.throws(() => settings({ ...env, ...invalid }))
})
