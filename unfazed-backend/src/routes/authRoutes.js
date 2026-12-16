const express = require('express')
const { body } = require('express-validator')
const { rateLimit } = require('express-rate-limit')

const {
  registerTherapist,
  loginTherapist,
  logoutTherapist
} = require('../controllers/authController')

const router = express.Router()

// Limit repeated authentication requests

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many attempts. Please try again later.'
  }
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
    .withMessage('Password must contain at least 12 characters')

]

// Authentication routes

router.post(
  '/register',
  authLimiter,
  registerValidation,
  registerTherapist
)

router.post(
  '/login',
  authLimiter,
  loginTherapist
)

router.post('/logout', logoutTherapist)

module.exports = router