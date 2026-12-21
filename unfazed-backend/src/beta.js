const jwt = require('jsonwebtoken')
const crypto = require('node:crypto')
const { rateLimit, ipKeyGenerator } = require('express-rate-limit')
const { parseCookie } = require('cookie')
const { User, Practice } = require('./practice')
const digest = (value) =>
  crypto.createHash('sha256').update(value).digest('hex')
function invitationHashes(value) {
  const list = (value || '').split(',').map((s) => s.trim())
  if (!list.every((s) => /^[a-f0-9]{64}$/.test(s)))
    throw Error('Set invite hashes')
  return new Set(list.map(scopeFor))
}
const scopeFor = (hash) => digest('workspace:' + hash)
function workspace(res, space, secure) {
  res.cookie(
    'beta_space',
    jwt.sign({ space }, process.env.JWT_SECRET, {
      audience: 'beta-space',
      expiresIn: '12h',
    }),
    { httpOnly: true, secure, sameSite: 'lax', maxAge: 43200000 },
  )
}
function gate(origin, invites) {
  const url = new URL(origin)
  if (
    url.origin !== origin ||
    url.protocol !== (invites ? 'https:' : 'http:') ||
    (!invites && url.hostname !== '127.0.0.1')
  )
    throw Error('Invalid beta origin')
  return async (req, res) => {
    if (
      (!invites && req.headers.host !== url.host) ||
      (req.headers.origin && req.headers.origin !== origin)
    )
      throw Error('Origin rejected')
    const ticket = parseCookie(req.headers.cookie || '').beta_space
    try {
      const decoded = jwt.verify(ticket, process.env.JWT_SECRET, {
        audience: 'beta-space',
        algorithms: ['HS256'],
      })
      if (!invites || invites.has(decoded.space)) {
        req.scope = decoded.space
        req.accessExpires = decoded.exp
      }
    } catch {}
    if (!req.scope) {
      if (!res) throw Error('Missing workspace')
      if (invites) {
        if (!['/api/health', '/api/mode', '/api/invite'].includes(req.path))
          throw Error('Invitation required')
        return
      }
      req.scope = crypto.randomUUID().replaceAll('-', '')
      workspace(res, req.scope, false)
    }
  }
}
const inviteLimit = rateLimit({
  skipSuccessfulRequests: true,
  windowMs: 15 * 60000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please wait 15 minutes.' },
})
function accept(req, res) {
  const invites = req.app.locals.invites
  const code = req.body.code
  if (
    !invites ||
    typeof code !== 'string' ||
    !invites.has(scopeFor(digest(code.trim())))
  )
    return res.status(403).json({
      message:
        'That invitation is not valid. Ask the project owner for a new one.',
    })
  res.clearCookie('unfazed_token', {
    secure: true,
    httpOnly: true,
    sameSite: 'lax',
  })
  workspace(res, scopeFor(digest(code.trim())), true)
  res.json({ success: true })
}
const pending = new Map()
const directory = require('./config/demo.json')
const slugFor = (scope, role) => role + '-' + digest(scope).slice(0, 16)
async function pair(scope) {
  const primary = slugFor(scope, 'therapist')
  const existing = await User.findOne({ space: scope, slug: primary })
  if (existing && (await Practice.exists({ _id: existing.id }))) return
  const hash = await require('bcryptjs').hash(crypto.randomUUID(), 10)
  async function account(key, name, fields = {}) {
    const slug = slugFor(scope, key)
    return (
      (await User.findOne({ space: scope, slug })) ||
      User.create({
        name,
        role: key === 'client' ? 'client' : 'therapist',
        space: scope,
        slug,
        email: slug + '@example.test',
        password_hash: hash,
        isEmailVerified: true,
        ...fields,
      })
    )
  }
  const client = await account('client', 'Devika Rao')
  // Create the switchable practice last so its presence marks a complete set.
  for (let i = directory.length - 1; i >= 0; i--) {
    const { fee, languages, focus, name } = directory[i]
    const owner = await account(i ? 'sample-' + i : 'therapist', name, {
      qualification: 'Fictional counselling practice',
      bio: i
        ? 'Try a first visit using only fictional intake details.'
        : 'Switch between demo roles here to explore appointments, shared notes and chat.',
      specializations: [focus],
      languages,
      services: ['Individual consultation', 'Follow-up'],
      fee,
      isProfileComplete: true,
    })
    if (await Practice.exists({ _id: owner.id })) continue
    const history = i
      ? {}
      : {
          clients: [
            {
              client: client.id,
              name: client.name,
              age: 25,
              city: 'Sample City',
              concern: 'Fictional study routines',
              history: 'Demo intake',
              consentAt: new Date(),
              consentVersion: 'demo-v1',
              status: 'active',
              tags: 'Demo',
            },
          ],
          sessions: [
            {
              sample: true,
              client: client.id,
              name: client.name,
              time: Date.now() - 86400000,
              service: 'Individual consultation',
              fee,
              duration: 45,
              buffer: 15,
              status: 'completed',
              notes: [
                {
                  type: 'shared',
                  format: 'Freeform',
                  body: 'Welcome to your fictional practice. Try sending a chat message.',
                  created: new Date(),
                },
              ],
            },
          ],
        }
    await Practice.create({
      _id: owner._id,
      hours: {
        days: i === 3 ? [6, 7] : [1, 2, 3, 4, 5, 6, 7],
        start: 540 + i * 30,
        end: 1080,
        duration: 45,
        buffer: 15,
        exceptions: {},
        blocked: [],
      },
      ...history,
    })
  }
}
async function ensure(scope) {
  if (!pending.has(scope))
    pending.set(
      scope,
      pair(scope).finally(() => pending.delete(scope)),
    )
  return pending.get(scope)
}
const limit = rateLimit({
  keyGenerator: (req) => req.scope || ipKeyGenerator(req.ip),
  windowMs: 900000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many switches. Please wait 15 minutes.' },
})
async function enter(req, res) {
  if (!req.app.locals.beta || !req.scope) return res.sendStatus(404)
  const role = req.body.role
  if (!['client', 'therapist'].includes(role))
    return res.status(400).json({ message: 'Choose a demo role.' })
  await ensure(req.scope)
  const user = await User.findOne({
    space: req.scope,
    role,
    slug: slugFor(req.scope, role),
  })
  const token = jwt.sign({ id: user.id, role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  })
  res.cookie('unfazed_token', token, {
    httpOnly: true,
    secure: process.env.FRONTEND_URL.startsWith('https:'),
    sameSite: 'lax',
    maxAge: 3600000,
  })
  res.json({ success: true })
}
module.exports = {
  scopeFor,
  gate,
  invitationHashes,
  inviteLimit,
  accept,
  ensure,
  enter,
  limit,
}
