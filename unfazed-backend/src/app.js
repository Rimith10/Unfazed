const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const cookieParser = require('cookie-parser')
const mongoose = require('mongoose')

const authRoutes = require('./routes/authRoutes')
const protect = require('./middleware/authMiddleware')

const app = express()
if (process.env.TRUST_PROXY_HOPS === '1') app.set('trust proxy', 1)

// Security

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
        frameSrc: ["'self'", 'https://*.razorpay.com'],
        connectSrc: [
          "'self'",
          'https://*.razorpay.com',
          'https://*.razorpay.in',
        ],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      },
    },
  }),
)
if (process.env.SERVE_UI === 'true') require('./web')(app)

// Frontend connection

app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  }),
)

app.post(
  '/api/webhook',
  express.raw({ type: 'application/json' }),
  require('./services/payments').webhook(require('./practice').Practice),
)
// Middleware

app.use(express.json({ limit: '100kb' }))

app.use(
  express.urlencoded({
    extended: true,
    limit: '100kb',
  }),
)

app.use(cookieParser())

// Welcome route

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to Unfazed API',
    version: '1.0.0',
  })
})

// Health check

app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1

  res.status(connected ? 200 : 503).json({
    success: connected,
    server: 'Running',
    database: connected ? 'Connected' : 'Disconnected',
    timestamp: new Date().toISOString(),
  })
})

app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (
    req.method !== 'GET' &&
    (req.headers.origin !== process.env.FRONTEND_URL ||
      !req.is('application/json') ||
      req.get('X-Unfazed') !== '1')
  )
    return res
      .status(403)
      .json({ message: 'Request origin or header rejected' })
  if (
    req.method === 'POST' &&
    (!req.body || Array.isArray(req.body) || typeof req.body !== 'object')
  )
    return res.status(400).json({ message: 'Expected a JSON object.' })
  next()
})
// Authentication APIs

app.use('/api/auth', authRoutes)

// Protected profile route

app.get('/api/auth/me', protect, (req, res) => {
  res.status(200).json({
    success: true,
    therapist: {
      demo: !!app.locals.demo,
      profile: req.therapist.role === 'therapist' ? req.therapist : undefined,
      role: req.therapist.role,
      id: req.therapist._id,
      name: req.therapist.name,
      email: req.therapist.email,
      slug: req.therapist.slug,
      isEmailVerified: req.therapist.isEmailVerified,
    },
  })
})

app.use('/api', require('./practice').router)
// Unknown routes

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Requested endpoint not found',
  })
})

// Global error handling

app.use((err, req, res, next) => {
  if (
    err.name === 'CastError' ||
    err.name === 'ValidationError' ||
    err instanceof SyntaxError
  )
    return res.status(400).json({ message: 'Invalid details' })
  if (err.public) return res.status(err.status).json({ message: err.message })
  if (err.name === 'VersionError' || err.code === 11000)
    return res
      .status(409)
      .json({ message: 'Details changed. Refresh and retry.' })
  console.error(err.name)

  const status = err.status || 500

  res.status(status).json({
    success: false,
    message: status === 400 ? 'Invalid request' : 'Something went wrong',
  })
})

module.exports = app
