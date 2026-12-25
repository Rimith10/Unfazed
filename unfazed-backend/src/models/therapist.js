const mongoose = require('mongoose')

const therapistSchema = new mongoose.Schema(
  {
    sessionVersion: { type: Number, default: 0 },
    phone: String,
    emailChange: { type: new mongoose.Schema({
      digest:String, expires:Number, attempts:Number, sent:Number,
    },{_id:false}), select:false },
    recovery: {
      type: new mongoose.Schema({
        digest: String, sent: Number, expires: Number, attempts: Number,
      }, { _id: false }),
      select: false,
    },
    betaExpiresAt: { type: Date, select: false },
    space: { type: String, select: false, index: true },
    plan: String,
    role: { type: String, enum: ['client', 'therapist'], default: 'therapist' },
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email address'],
    },

    password_hash: {
      type: String,
      required: true,
      select: false,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },

    fee: Number,
    services: [String],
    bio: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },

    specializations: [
      {
        type: String,
        trim: true,
        maxlength: 100,
      },
    ],

    languages: [
      {
        type: String,
        trim: true,
        maxlength: 50,
      },
    ],

    qualification: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },

    experience: {
      type: Number,
      min: 0,
      default: 0,
    },

    favourites: [String],
    profileImage: {
      type: String,
      default: '',
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    isProfileComplete: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },

  {
    timestamps: true,

    toJSON: {
      transform: function (doc, ret) {
        delete ret.emailChange
        delete ret.recovery
        delete ret.password_hash
        return ret
      },
    },
  },
)

module.exports = mongoose.model('Therapist', therapistSchema)

