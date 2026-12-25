const mongoose = require('mongoose')
const jwt = require('jsonwebtoken')
const { randomUUID } = require('node:crypto')

// Only session metadata is stored. Refresh credentials are signed separately
// by audience and rotate when a short-lived access cookie expires.
const Session = mongoose.model('LoginSession', new mongoose.Schema({
  _id: String,
  user: String,
  generation: Number,
  rotatedAt: Date,
  expires: { type: Date, expires: 0 },
}))
const now = () => Math.floor(Date.now() / 1000)
const options = () => ({
  httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/',
})
const sign = (claims) => jwt.sign(claims, process.env.JWT_SECRET)
function issue(res, claims, generation, until) {
  const exp = Math.min(now() + 3600, until)
  const token = sign({ ...claims, exp })
  res.cookie('unfazed_token', token, { ...options(), maxAge: (exp - now()) * 1000 })
  res.cookie('unfazed_refresh', sign({ ...claims, aud: 'refresh', generation, exp: until }),
    { ...options(), maxAge: (until - now()) * 1000 })
  return token
}

function readRefresh(req) {
  try {
    return jwt.verify(req.cookies.unfazed_refresh, process.env.JWT_SECRET,
      { algorithms: ['HS256'], audience: 'refresh' })
  } catch {
    return null
  }
}

async function revoke(req, res) {
  let refresh = readRefresh(req)
  if (!refresh && req.cookies.unfazed_token) {
    try {
      refresh = jwt.verify(req.cookies.unfazed_token, process.env.JWT_SECRET, { algorithms: ['HS256'] })
    } catch {
      // Still clear expired browser cookies.
    }
  }
  if (refresh?.sid) {
    await Session.deleteOne({ _id: refresh.sid, user: refresh.id })
    req.app.locals.disconnectSession?.(refresh.sid)
  }
  res.clearCookie('unfazed_refresh', options())
}

async function start(req, res, user) {
  await revoke(req, res)
  const until = now() + (req.body.remember === true ? 30 : 3) * 86400
  const sid = randomUUID()
  await Session.create({ _id: sid, user: user.id, generation: 0, expires: new Date(until * 1000) })
  issue(res, { id: user.id, role: user.role, version: user.sessionVersion || 0, sid }, 0, until)
}

function active(sid, id) {
  return Session.findOne({ _id: sid, user: id, expires: { $gt: new Date(Date.now()) } })
}

async function renew(req, res) {
  const r = readRefresh(req)
  if (!r?.sid) return null
  const { id, role, version, sid, generation, exp } = r
  const user = await require('../models/therapist').findById(id)
  if (!user?.isActive || !user.isEmailVerified || role !== user.role ||
      version !== (user.sessionVersion || 0)) return null
  const session = await Session.findOneAndUpdate(
    { _id: sid, user: id, generation, expires: { $gt: new Date(Date.now()) } },
    { $inc: { generation: 1 }, $set: { rotatedAt: new Date(Date.now()) } },
    { returnDocument: 'after' },
  )
  const claims = { id, role, version, sid }
  if (session) return issue(res, claims, generation + 1, exp)
  // Simultaneous page requests may carry the previous cookie. Allow only
  // the in-flight request, without issuing another browser credential.
  const current = await active(sid, id)
  if (current?.generation === generation + 1 && Date.now() - current.rotatedAt.getTime() < 10000)
    return sign({ ...claims, exp: Math.min(now() + 10, exp) })
  return null
}
module.exports = { start, active, renew, revoke }
