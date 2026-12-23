const { randomInt, createHmac } = require('node:crypto')
const bcrypt = require('bcryptjs')
const User = require('../models/therapist')
const sendEmail = require('../services/emailService')

const eligible = { isActive: true, isEmailVerified: true, space: { $exists: false } }
const digest = (email, code) => createHmac('sha256', process.env.JWT_SECRET)
  .update(JSON.stringify(['password-reset', email, code])).digest('hex')

async function issue(email) {
  const code = String(randomInt(1000000)).padStart(6, '0')
  const now = Date.now()
  const user = await User.findOneAndUpdate({
    ...eligible, email,
    $or: [
      { 'recovery.sent': { $exists: false } },
      { 'recovery.sent': { $lte: now - 60000 } },
    ],
  }, { $set: { recovery: {
    sent: now, expires: now + 600000, attempts: 0, digest: digest(email, code),
  } } })
  if (!user) return
  const text = 'Your Unfazed password reset code is ' + code +
    '. It expires in 10 minutes. Never share this code. If you did not request it, ignore this email.'
  await sendEmail({ to: email, subject: 'Reset your Unfazed password', text, html: '<p>' + text + '</p>' })
}

function requestReset(req, res) {
  const email = req.body.email.trim().toLowerCase()
  // Return the same response before any account lookup or email delivery.
  res.status(202).json({ message: 'If this email belongs to a verified account, a code will arrive shortly.' })
  issue(email).catch(() => console.error('Password reset request failed'))
}

async function reset(req, res) {
  const email = req.body.email.trim().toLowerCase()
  const { otp, password } = req.body
  if (typeof password !== 'string' || !password.trim() || password.length < 12 || Buffer.byteLength(password) > 72)
    return res.status(400).json({ field: 'password', message: 'Use at least 12 characters and at most 72 bytes.' })
  const invalid = () => res.status(400).json({ field: 'otp', message: 'Invalid or expired code. Try again or request a new code.' })
  if (typeof otp !== 'string' || !/^\d{6}$/.test(otp)) return invalid()
  const match = digest(email, otp)
  const query = () => ({ ...eligible, email, 'recovery.expires': { $gt: Date.now() }, 'recovery.attempts': { $lt: 5 } })
  const user = await User.findOne({ ...query(), 'recovery.digest': match })
  if (!user) {
    await User.updateOne({ ...query(), 'recovery.digest': { $ne: match } }, { $inc: { 'recovery.attempts': 1 } })
    return invalid()
  }
  const hash = await bcrypt.hash(password, 12)
  // Atomically consume the code, including when two requests race.
  const result = await User.updateOne({ ...query(), _id: user._id, 'recovery.digest': match }, {
    $set: { password_hash: hash }, $unset: { recovery: 1 }, $inc: { sessionVersion: 1 },
  })
  if (!result.modifiedCount) return invalid()
  req.app.locals.disconnectUser?.(user.id)
  res.json({ message: 'Password updated. Log in with your new password.' })
}
module.exports = { requestReset, reset }
