const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const cookieParser = require('cookie-parser')
const mongoose = require('mongoose')

const authRoutes = require('./routes/authRoutes')
const protect = require('./middleware/authMiddleware')

const app = express()
if (process.env.TRUST_PROXY_HOPS === '1') app.set('trust proxy', 1)

// Public entry creates a workspace. Private routes still require a scoped role.
app.use(async (req, res, next) => {
  if (app.locals.authorize) {
    try {
      await app.locals.authorize(req, res)
    } catch {
      return res.sendStatus(403)
    }
    res.set('Cache-Control', 'private, no-store')
  }
  if (app.locals.beta && req.path.toLowerCase().startsWith('/api/')) {
    if (req.path === '/api/health') return next()
    if (req.path === '/api/mode' && req.method === 'GET' && !req.scope)
      return beta.issue(req, res, next)
    if (!req.scope)
      return res
        .status(403)
        .json({ message: 'Workspace expired. Reload to start a new demo.' })
    return beta.traffic(req, res, () => {
      if (
        req.method !== 'POST' ||
        [
          '/api/leave',
          '/api/feedback',
          '/api/socket-ticket',
          '/api/typing',
          '/api/read',
        ].includes(req.path)
      )
        return next()
      return beta.writes(req, res, next)
    })
  }
  next()
})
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
  (req, res, next) => (app.locals.beta ? res.sendStatus(404) : next()),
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
  const connected =
    mongoose.connection.readyState === 1 &&
    (!app.locals.beta || app.locals.feedback?.db.readyState === 1)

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
app.get('/api/mode', (req, res) =>
  res.json({
    beta: !!app.locals.beta,
    simulation: !!app.locals.demo,
    feedback: !!app.locals.feedback,
    ...(app.locals.academicRelease ? { academicRelease: true } : {}),
  }),
)
const feedback = require('./feedback')
app.post('/api/feedback', feedback.limit, feedback.submit)
app.all('/api/feedback{/*path}', (req, res) => res.sendStatus(404))
const beta = require('./beta')
app.post('/api/leave', (req, res) => {
  for (const cookie of ['unfazed_token', 'pending', 'beta_space'])
    res.clearCookie(cookie, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.FRONTEND_URL.startsWith('https:'),
    })
  res.json({ success: true })
})
app.post('/api/demo', beta.limit, beta.enter)
app.post('/api/socket-ticket', protect, (req, res) => {
  const user = req.therapist
  const remaining = req.sessionUntil || require('jsonwebtoken').decode(
    req.cookies.unfazed_token,
  ).exp
  const until = Math.min(remaining, req.accessExpires || remaining)
  const ticket = require('jsonwebtoken').sign(
    { id: user.id, role: user.role, scope: req.scope, sid: req.sessionId, version: user.sessionVersion || 0, until },
    process.env.JWT_SECRET,
    { audience: 'chat-only', expiresIn: '30s' },
  )
  res.json({ ticket })
})
app.use('/api/auth', (req, res, next) => {
  if (app.locals.beta && !['/me', '/logout'].includes(req.path))
    return res
      .status(403)
      .json({ message: 'Use a private demo account during beta.' })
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
      academicUpgrade: !!app.locals.academicRelease && req.therapist.role === 'therapist',
      canDelete: !!(app.locals.privateReview || app.locals.academicRelease) && !app.locals.beta,
      profile: req.therapist.role === 'therapist' ? req.therapist : undefined,
      role: req.therapist.role,
      favourites: req.therapist.favourites,
      id: req.therapist._id,
      name: req.therapist.name,
      email: req.therapist.email,
      phone: req.therapist.phone,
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
