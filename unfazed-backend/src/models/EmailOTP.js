const mongoose = require('mongoose')

const emailOTPSchema = new mongoose.Schema(
  {
    therapist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      unique: true
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },

    otpHash: {
      type: String,
      required: true,
      select: false
    },

    expiresAt: {
      type: Date,
      required: true
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },

    lastSentAt: {
      type: Date,
      default: Date.now
    }
  },

  {
    timestamps: true
  }
)

// Automatically remove expired OTP records

emailOTPSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
)

module.exports = mongoose.model(
  'EmailOTP',
  emailOTPSchema
)