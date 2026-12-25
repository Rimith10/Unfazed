// Hosted academic release: genuine email verification and persistent fictional practices.
// Never load dotenv or reuse beta data. No live payments or real clinical care.
const ORIGIN = 'https://unfazed-serenity.vercel.app'
const DB = 'unfazed_release'
function invalid(field) {
  const error = new Error('Release setting rejected')
  error.releaseField = field
  throw error
}
function settings(env = process.env) {
  if (env.FRONTEND_URL !== ORIGIN) invalid('FRONTEND_URL: expected the exact HTTPS final frontend origin, no trailing slash')
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) invalid('JWT_SECRET: missing or shorter than 32 characters')
  if (!env.OTP_SECRET || env.OTP_SECRET.length < 32) invalid('OTP_SECRET: missing or shorter than 32 characters')
  if (env.JWT_SECRET === env.OTP_SECRET) invalid('JWT_SECRET and OTP_SECRET must be different')
  if (!env.BREVO_API_KEY) invalid('BREVO_API_KEY: missing')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.BREVO_SENDER_EMAIL || '')) invalid('BREVO_SENDER_EMAIL: missing or invalid email format')
  let url
  try { url = new URL(env.RELEASE_DATA_URI) } catch { invalid('RELEASE_DATA_URI: missing or invalid URI format') }
  if (url.protocol !== 'mongodb+srv:' || !url.hostname.endsWith('.mongodb.net') ||
      url.pathname !== '/' + DB || !url.username || !url.password ||
      [...url.searchParams.keys()].some(k => !['retryWrites', 'w', 'appName', 'authSource'].includes(k)))
    invalid('RELEASE_DATA_URI: expected mongodb+srv, Atlas hostname, credentials and /unfazed_release; supported query keys: retryWrites, w, appName, authSource')
  const paymentKeys = [env.RAZORPAY_KEY_ID, env.RAZORPAY_KEY_SECRET, env.RAZORPAY_WEBHOOK_SECRET]
  if (paymentKeys.some(Boolean) && (!paymentKeys.every(Boolean) || !paymentKeys[0].startsWith('rzp_test_')))
    invalid('RAZORPAY settings: supply all three test-mode values, or none')
  return { uri: env.RELEASE_DATA_URI }
}
let stage = 'environment validation'
async function main() {
  const { uri } = settings()
  stage = 'loading application'
  process.env.NODE_ENV = 'production'
  process.env.SERVE_UI = 'false'
  process.env.TRUST_PROXY_HOPS = '1'
  const app = require('./src/app')
  app.locals.academicRelease = true
  const mongoose = require('mongoose')
  stage = 'connecting to Atlas'
  await mongoose.connect(uri, { dbName: DB, tls: true, serverSelectionTimeoutMS: 10000 })
  stage = 'initializing Atlas indexes'
  await Promise.all(Object.values(mongoose.models).map(m => m.init()))
  stage = 'initializing subscription configuration'
  await require('./src/services/entitlements').configure()
  stage = 'starting HTTP service'
  const server = require('./src/realtime')(app, Number(process.env.PORT) || 10000, '0.0.0.0')
  const stopMail = require('./src/services/mailQueue').start(require('./src/practice'))
  process.once('SIGTERM', () => {
    stopMail()
    server.close(async () => { await mongoose.disconnect(); process.exit(0) })
  })
}
module.exports = { settings }
if (require.main === module) main().catch(error => {
  // Only static field/stage labels and an allowlisted driver error name. Never log raw error text or URIs.
  const name = ['MongoServerError', 'MongoServerSelectionError', 'MongooseServerSelectionError', 'MongoParseError', 'MongoNetworkError', 'MongoNetworkTimeoutError', 'Error', 'TypeError'].includes(error.name) ? error.name : 'UnexpectedError'
  const code = Number.isInteger(error.code) ? ` (code ${error.code})` : ''
  console.error('Release unavailable at ' + stage + ': ' + (error.releaseField || name + code))
  process.exit(1)
})
