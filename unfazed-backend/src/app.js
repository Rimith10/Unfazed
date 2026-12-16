const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const cookieParser = require('cookie-parser')
const mongoose = require('mongoose')

const authRoutes = require('./routes/authRoutes')
const protect = require('./middleware/authMiddleware')

const app = express()

// Security

app.use(helmet())

// Frontend connection

app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true
  })
)

// Middleware

app.use(express.json({ limit: '100kb' }))

app.use(express.urlencoded({
  extended: true,
  limit: '100kb'
}))

app.use(cookieParser())

// Welcome route

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to Unfazed API',
    version: '1.0.0'
  })
})

// Health check

app.get('/api/health', (req, res) => {

  const connected = mongoose.connection.readyState === 1

  res.status(connected ? 200 : 503).json({
    success: connected,
    server: 'Running',
    database: connected ? 'Connected' : 'Disconnected',
    timestamp: new Date().toISOString()
  })
})

// Authentication APIs

app.use('/api/auth', authRoutes)

// Protected profile route

app.get('/api/auth/me', protect, (req, res) => {

  res.status(200).json({
    success: true,
    therapist: {
      id: req.therapist._id,
      name: req.therapist.name,
      email: req.therapist.email,
      slug: req.therapist.slug,
      isEmailVerified: req.therapist.isEmailVerified
    }
  })
})

// Unknown routes

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Requested endpoint not found'
  })
})

// Global error handling

app.use((err, req, res, next) => {

  console.error(err.name)

  const status = err.status || 500

  res.status(status).json({
    success: false,
    message: status === 400
      ? 'Invalid request'
      : 'Something went wrong'
  })
})

module.exports = app