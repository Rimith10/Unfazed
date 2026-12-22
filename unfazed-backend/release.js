// Hosted academic release: genuine email verification and persistent fictional practices.
// Never load dotenv or reuse beta data. No live payments or real clinical care.
const ORIGIN = 'https://unfazed-serenity.vercel.app'
const DB = 'unfazed_release'
function settings(env = process.env) {
  if (env.FRONTEND_URL !== ORIGIN ||
      !env.JWT_SECRET || env.JWT_SECRET.length < 32 ||
      !env.OTP_SECRET || env.OTP_SECRET.length < 32 ||
      env.JWT_SECRET === env.OTP_SECRET ||
      !env.BREVO_API_KEY ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.BREVO_SENDER_EMAIL || ''))
    throw Error('Incomplete release settings')
  const url = new URL(env.RELEASE_DATA_URI)
  if (url.protocol !== 'mongodb+srv:' || !url.hostname.endsWith('.mongodb.net') ||
      url.pathname !== '/' + DB || !url.username || !url.password ||
      [...url.searchParams.keys()].some(k => !['retryWrites', 'w', 'appName', 'authSource'].includes(k)))
    throw Error('Use the dedicated release Atlas database')
  const paymentKeys = [env.RAZORPAY_KEY_ID, env.RAZORPAY_KEY_SECRET, env.RAZORPAY_WEBHOOK_SECRET]
  if (paymentKeys.some(Boolean) && (!paymentKeys.every(Boolean) || !paymentKeys[0].startsWith('rzp_test_')))
    throw Error('Supply all test-mode payment settings, or none')
  return { uri: env.RELEASE_DATA_URI }
}
async function main() {
  const { uri } = settings()
  process.env.NODE_ENV = 'production'
  process.env.SERVE_UI = 'false'
  process.env.TRUST_PROXY_HOPS = '1'
  const app = require('./src/app')
  app.locals.academicRelease = true
  const mongoose = require('mongoose')
  await mongoose.connect(uri, { dbName: DB, tls: true, serverSelectionTimeoutMS: 10000 })
  await Promise.all(Object.values(mongoose.models).map(m => m.init()))
  await require('./src/services/entitlements').configure()
  const server = require('./src/realtime')(app, Number(process.env.PORT) || 10000, '0.0.0.0')
  process.once('SIGTERM', () => {
    server.close(async () => { await mongoose.disconnect(); process.exit(0) })
  })
}
module.exports = { settings }
if (require.main === module) main().catch(() => {
  console.error('Release unavailable. Check the release environment and Atlas permissions.')
  process.exit(1)
})
