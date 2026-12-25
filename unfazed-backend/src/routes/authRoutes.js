const express = require('express')
const { body } = require('express-validator')
const { rateLimit } = require('express-rate-limit')

const {
  registerTherapist,
  loginTherapist,
  logoutTherapist,
} = require('../controllers/authController')

const { pending, sendOTP, verifyOTP } = require('../controllers/otpController')

const router = express.Router()

// Authentication rate limiter

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many attempts. Please try again later.',
  },
})

// OTP sending rate limiter

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many OTP requests. Try again later.',
  },
})

// OTP verification rate limiter

const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many verification attempts.',
  },
})

// Registration validation

const registerValidation = [
  body('name')
    .isString()
    .bail()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Enter a valid full name'),

  body('email')
    .isString()
    .bail()
    .trim()
    .isEmail()
    .withMessage('Enter a valid email address'),

  body('password')
    .isString()
    .bail()
    .isLength({ min: 12 })
    .withMessage('Password must contain at least 12 characters'),
]

const account = rateLimit({
  windowMs: 900000,
  limit: 12,
  keyGenerator: (r) =>
    r.pending?.email ||
    (typeof r.body?.email === 'string'
      ? r.body.email.trim().toLowerCase().slice(0, 254)
      : 'invalid'),
  message: { message: 'Account request limit reached. Try later.' },
})
// Authentication routes

router.post(
  '/register',
  authLimiter,
  account,
  registerValidation,
  registerTherapist,
)

router.post('/login', authLimiter, account, loginTherapist)

router.post(
  '/delete',
  authLimiter,
  require('../middleware/authMiddleware'),
  require('../controllers/deleteAccount'),
)

router.post('/logout', logoutTherapist)

const recovery = require('../controllers/passwordReset')
const resetEmail = [
  body('email').isString().bail().trim().isLength({ max: 254 }).isEmail(),
  (req, res, next) => {
    if (!require('express-validator').validationResult(req).isEmpty())
      return res.status(400).json({ field: 'email', message: 'Enter a valid email address.' })
    next()
  },
]
router.post('/forgot-password', otpLimiter, resetEmail, account, recovery.requestReset)
router.post('/reset-password', verifyLimiter, resetEmail, account, (req, res, next) =>
  recovery.reset(req, res).catch(next),
)

// OTP routes

router.post('/send-otp', otpLimiter, pending, account, sendOTP)

router.post('/verify-otp', verifyLimiter, pending, account, verifyOTP)

const settings = require('../controllers/settings')
const signedIn = require('../middleware/authMiddleware')
router.post('/settings',authLimiter,signedIn,settings.update)
router.post('/email-code',otpLimiter,signedIn,resetEmail,account,settings.send)
router.post('/email-change',verifyLimiter,signedIn,resetEmail,account,settings.verify)
module.exports = router

