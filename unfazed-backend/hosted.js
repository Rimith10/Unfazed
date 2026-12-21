// Render entry point. Dedicated beta databases only. Never reads dotenv or MONGO_URI.
const mongoose = require('mongoose')
function atlas(key, name, env = process.env) {
  const uri = env[key]
  const url = new URL(uri)
  if (
    url.protocol !== 'mongodb+srv:' ||
    !url.hostname.endsWith('.mongodb.net') ||
    url.pathname !== '/' + name ||
    !url.username ||
    !url.password ||
    [...url.searchParams.keys()].some(
      (key) => !['retryWrites', 'w', 'appName', 'authSource'].includes(key),
    )
  )
    throw Error('Invalid dedicated Atlas settings')
  return uri
}
// Validate the entire configuration before making any connection.
function settings(env = process.env) {
  const origin = env.FRONTEND_URL
  if (!origin || !env.JWT_SECRET || env.JWT_SECRET.length < 32)
    throw Error('Invalid server settings')
  const beta = require('./src/beta')
  const invites = beta.invitationHashes(env.BETA_INVITE_HASHES)
  const authorize = beta.gate(origin, invites)
  const data = atlas('BETA_DATA_URI', 'unfazed_beta_test', env)
  const feedback = atlas('BETA_FEEDBACK_URI', 'unfazed_feedback_test', env)
  if (new URL(data).username === new URL(feedback).username)
    throw Error('Separate database accounts required')
  return { data, feedback, invites, authorize }
}
async function main() {
  const review = process.argv.includes('--feedback')
  const config = review ? null : settings()
  const connection = await mongoose
    .createConnection(
      review
        ? atlas('BETA_REVIEW_URI', 'unfazed_feedback_test')
        : config.feedback,
      {
        dbName: 'unfazed_feedback_test',
        tls: true,
        autoIndex: false,
        autoCreate: false,
      },
    )
    .asPromise()
  const Feedback = require('./src/feedback').model(connection)
  if (review) {
    try {
      for await (const row of Feedback.find({}, { _id: 0 })
        .sort({ createdAt: -1 })
        .lean()
        .cursor())
        console.log(
          JSON.stringify(row).replace(/[\u0080-\u009f\u202a-\u202e]/g, ''),
        )
    } finally {
      await connection.close()
    }
    return
  }
  const { invites, authorize } = config
  process.env.SERVE_UI = 'false'
  process.env.NODE_ENV = 'production'
  for (const key of [
    'MONGO_URI',
    'EMAIL_USER',
    'EMAIL_PASS',
    'RAZORPAY_KEY_ID',
    'RAZORPAY_KEY_SECRET',
    'RAZORPAY_WEBHOOK_SECRET',
  ])
    delete process.env[key]
  const app = require('./src/app')
  Object.assign(app.locals, {
    demo: true,
    beta: true,
    invites,
    authorize,
    feedback: Feedback,
  })
  await mongoose.connect(config.data, {
    dbName: 'unfazed_beta_test',
    tls: true,
  })
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()))
  await require('./src/services/entitlements').configure()
  const server = require('./src/realtime')(
    app,
    Number(process.env.PORT) || 10000,
    '0.0.0.0',
  )
  process.once('SIGTERM', async () => {
    server.close()
    await mongoose.disconnect()
    process.exit(0)
  })
}
module.exports = { atlas, settings }
if (require.main === module)
  main().catch(() => {
    console.error(
      'Beta unavailable. Check restricted deployment settings and Atlas permissions.',
    )
    process.exit(1)
  })
