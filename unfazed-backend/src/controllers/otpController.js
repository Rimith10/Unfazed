const Therapist = require('../models/therapist')
const EmailOTP = require('../models/EmailOTP')

const { generateOTP, hashOTP, sendOTPEmail } = require('../services/otpService')

// OTP configuration

const OTP_VALIDITY = 10 * 60 * 1000
const RESEND_COOLDOWN = 60 * 1000
const MAX_ATTEMPTS = 5

async function pending(req, res, next) {
  let id
  try {
    id = require('jsonwebtoken').verify(
      req.cookies.pending,
      process.env.JWT_SECRET,
    ).pending
  } catch {}
  if (id)
    req.pending = await Therapist.findOne({
      _id: id,
      isActive: true,
      isEmailVerified: false,
    })
  if (!req.pending)
    return res
      .status(401)
      .json({ message: 'Log in again to resume verification.' })
  next()
}
// Send or resend OTP

async function sendOTP(req, res) {
  try {
    const therapist = req.pending

    if (!therapist) {
      return res.status(401).json({
        success: false,
        message: 'Unable to verify account details',
      })
    }

    const now = Date.now()

    const otp = generateOTP()

    const otpHash = hashOTP(therapist.id + ':' + otp)

    let record

    try {
      record = await EmailOTP.findOneAndUpdate(
        {
          therapist: therapist._id,
          lastSentAt: {
            $lte: new Date(now - RESEND_COOLDOWN),
          },
        },
        {
          $set: {
            email: therapist.email,
            otpHash,
            expiresAt: new Date(now + OTP_VALIDITY),
            attempts: 0,
            lastSentAt: new Date(now),
          },
        },
        {
          upsert: true,
          returnDocument: 'after',
          runValidators: true,
        },
      )
    } catch (error) {
      if (error.code === 11000) {
        return res.status(429).json({
          success: false,
          pending: true,
          message: 'Please wait 60 seconds before requesting another OTP',
        })
      }

      throw error
    }

    try {
      if (req.app.locals.failMail) throw Error('Delivery failed')
      if (!req.app.locals.demo) await sendOTPEmail(therapist.email, otp)
    } catch (error) {
      await EmailOTP.deleteOne({
        _id: record._id,
        otpHash,
      })

      throw error
    }

    return res.status(200).json({
      success: true,
      message: 'Verification code sent successfully',
      pending: true,
      demoCode: req.app.locals.demo ? otp : undefined,
      expiresIn: 600,
      resendAfter: 60,
    })
  } catch (error) {
    console.error('OTP sending error:', error.name)

    return res.status(500).json({
      success: false,
      pending: true,
      message: 'Unable to send verification code',
    })
  }
}

// Verify OTP

async function verifyOTP(req, res) {
  try {
    const { otp } = req.body || {}

    if (typeof otp !== 'string' || !/^[0-9]{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid six-digit OTP',
      })
    }

    const therapist = req.pending

    if (!therapist) {
      return res.status(401).json({
        success: false,
        message: 'Unable to verify account details',
      })
    }

    const otpHash = hashOTP(therapist.id + ':' + otp)

    // Consume the OTP only if it is valid

    const validOTP = await EmailOTP.findOneAndDelete({
      therapist: therapist._id,
      email: therapist.email,
      otpHash,
      expiresAt: { $gt: new Date() },
      attempts: { $lt: MAX_ATTEMPTS },
    })

    if (!validOTP) {
      const failedAttempt = await EmailOTP.findOneAndUpdate(
        {
          therapist: therapist._id,
          email: therapist.email,
          otpHash: { $ne: otpHash },
          expiresAt: { $gt: new Date() },
          attempts: { $lt: MAX_ATTEMPTS },
        },
        {
          $inc: { attempts: 1 },
        },
        {
          returnDocument: 'after',
        },
      )

      if (!failedAttempt) {
        return res.status(400).json({
          success: false,
          message: 'OTP expired or unavailable. Request a new code.',
        })
      }

      const remaining = MAX_ATTEMPTS - failedAttempt.attempts

      if (remaining === 0) {
        return res.status(429).json({
          success: false,
          message: 'Too many incorrect attempts. Request a new OTP.',
        })
      }

      return res.status(400).json({
        success: false,
        field: 'otp',
        message: `Incorrect OTP. ${remaining} attempts remaining.`,
      })
    }

    // Mark account as verified

    const updatedTherapist = await Therapist.findOneAndUpdate(
      {
        _id: therapist._id,
        email: therapist.email,
        isActive: true,
        isEmailVerified: false,
      },
      {
        $set: {
          isEmailVerified: true,
        },
      },
      {
        returnDocument: 'after',
      },
    )

    if (!updatedTherapist) {
      return res.status(409).json({
        success: false,
        message: 'Account details have changed',
      })
    }

    res.clearCookie('pending')
    return res.status(200).json({
      success: true,
      message: 'Email verified successfully. You can now log in.',
    })
  } catch (error) {
    console.error('OTP verification error:', error.name)

    return res.status(500).json({
      success: false,
      message: 'Email verification failed',
    })
  }
}

module.exports = {
  pending,
  sendOTP,
  verifyOTP,
}
