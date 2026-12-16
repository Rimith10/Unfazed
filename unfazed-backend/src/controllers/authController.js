const Therapist = require('../models/Therapist')
const generateSlug = require('../utils/generateSlug')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { validationResult } = require('express-validator')

// Register a therapist

async function registerTherapist(req, res) {

  try {

    const errors = validationResult(req)

    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array().map(error => ({
          field: error.path,
          message: error.msg
        }))
      })
    }

    const { name, email, password } = req.body

    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !name.trim() ||
      !email.trim() ||
      !password.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required'
      })
    }

    const normalizedEmail = email.trim().toLowerCase()

    // Check existing account

    const existingTherapist = await Therapist.exists({
      email: normalizedEmail
    })

    if (existingTherapist) {
      return res.status(409).json({
        success: false,
        message: 'Unable to register with this email'
      })
    }

    // Password validation

    if (
      password.length < 12 ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      return res.status(400).json({
        success: false,
        message: 'Use at least 12 characters and at most 72 bytes'
      })
    }

    // Hash password

    const hashedPassword = await bcrypt.hash(password, 12)

    // Generate unique profile address

    const slug = await generateSlug(name)

    // Create account

    const therapist = await Therapist.create({
      name: name.trim(),
      email: normalizedEmail,
      password_hash: hashedPassword,
      slug,
      isEmailVerified: false
    })

    return res.status(201).json({
      success: true,
      message: 'Account created. Email verification is pending.',
      therapist: {
        id: therapist._id,
        name: therapist.name,
        email: therapist.email,
        slug: therapist.slug,
        isEmailVerified: therapist.isEmailVerified
      }
    })

  } catch (error) {

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Account details conflict. Please try again.'
      })
    }

    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Please enter valid registration details'
      })
    }

    console.error('Registration error:', error.name)
console.error('Error code:', error.code)
console.error('Error location:', error.stack?.split('\n')[1])

    return res.status(500).json({
      success: false,
      message: 'Registration failed. Please try again.'
    })
  }
}

// Login therapist

async function loginTherapist(req, res) {

  try {

    const { email, password } = req.body

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      })
    }

    const therapist = await Therapist.findOne({
      email: email.trim().toLowerCase()
    }).select('+password_hash')

    if (!therapist) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      })
    }

    const passwordMatches = await bcrypt.compare(
      password,
      therapist.password_hash
    )

    if (!passwordMatches || !therapist.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      })
    }

    // Require email verification

    if (!therapist.isEmailVerified) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email before logging in'
      })
    }

    // Generate authentication token

    const token = jwt.sign(
      {
        id: therapist._id.toString(),
        role: 'therapist'
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '1h'
      }
    )

    // Store token in HTTP-only cookie

    res.cookie('unfazed_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 1000
    })

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      therapist: {
        id: therapist._id,
        name: therapist.name,
        email: therapist.email,
        slug: therapist.slug,
        isProfileComplete: therapist.isProfileComplete
      }
    })

  } catch (error) {

    console.error('Login error:', error.name)

    return res.status(500).json({
      success: false,
      message: 'Login failed. Please try again.'
    })
  }
}

// Logout therapist

function logoutTherapist(req, res) {

  res.clearCookie('unfazed_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax'
  })

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  })
}

module.exports = {
  registerTherapist,
  loginTherapist,
  logoutTherapist
}