require('dotenv').config({ quiet: true })
if (
  !process.env.FRONTEND_URL ||
  !process.env.JWT_SECRET ||
  !process.env.OTP_SECRET
)
  throw Error('Set FRONTEND_URL, JWT_SECRET and OTP_SECRET before starting')

const app = require('./src/app')
const connectDB = require('./src/config/db')

const PORT = process.env.PORT || 5000

async function startServer() {
  await connectDB()
  await require('./src/services/entitlements').configure()

  require('./src/realtime')(app, PORT).on('listening', () => {
    console.log('--------------------------------')
    console.log('Unfazed Backend Started')
    console.log(`Server: http://localhost:${PORT}`)
    console.log(`Environment: ${process.env.NODE_ENV}`)
    console.log('--------------------------------')
  })
}

startServer()
