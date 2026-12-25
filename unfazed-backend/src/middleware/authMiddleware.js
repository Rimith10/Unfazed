const sessions = require('../services/sessions')
const jwt = require('jsonwebtoken')
const Therapist = require('../models/therapist')

async function protect(req, res, next) {
  try {
    let token = req.cookies.unfazed_token
    if (req.app?.locals.academicRelease && req.cookies.unfazed_refresh &&
        (!token || jwt.decode(token)?.exp <= Date.now() / 1000)) {
      token = await sessions.renew(req, res)
      req.cookies.unfazed_token = token
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Please log in to continue',
      })
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
    })

    if (decoded.aud) return res.status(401).json({ message: 'Invalid session' })
    const therapist = await Therapist.findOne({
      _id: decoded.id,
      ...(req.scope ? { space: req.scope } : {}),
    })

    if (
      !therapist ||
      !therapist.isActive ||
      !therapist.isEmailVerified ||
      (decoded.version ?? 0) !== (therapist.sessionVersion ?? 0) ||
      decoded.role !== therapist.role
    ) {
      return res.status(401).json({
        success: false,
        message: 'Access denied',
      })
    }

    if (decoded.sid) {
      const session = await sessions.active(decoded.sid, therapist.id)
      if (!session) return res.status(401).json({ message: 'Session ended' })
      req.sessionId = decoded.sid
      req.sessionUntil = session.expires.getTime() / 1000
    }
    req.therapist = therapist

    next()
  } catch (error) {
    if (
      error.name === 'TokenExpiredError' ||
      error.name === 'JsonWebTokenError' ||
      error.name === 'NotBeforeError'
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session. Please log in again.',
      })
    }

    next(error)
  }
}

module.exports = protect

