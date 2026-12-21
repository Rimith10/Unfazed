const jwt = require('jsonwebtoken')
const crypto = require('node:crypto')
const { rateLimit, ipKeyGenerator } = require('express-rate-limit')
const { parseCookie } = require('cookie')
const { User, Practice } = require('./practice')
const digest = (value) =>
  crypto.createHash('sha256').update(value).digest('hex')
const lifetime = 12 * 3600
const windowMs = 15 * 60000
const issueLimit = rateLimit({
  windowMs,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Workspace limit reached. Please try again in 15 minutes.',
  },
})
function issue(req, res, next) {
  return issueLimit(req, res, () => {
    const space = crypto.randomBytes(32).toString('hex')
    res.cookie(
      'beta_space',
      jwt.sign({ space }, process.env.JWT_SECRET, {
        audience: 'public-beta-space',
        expiresIn: lifetime,
      }),
      {
        httpOnly: true,
        secure: process.env.FRONTEND_URL.startsWith('https:'),
        sameSite: 'lax',
        maxAge: lifetime * 1000,
      },
    )
    next()
  })
}
const traffic = rateLimit({
  windowMs: 60000,
  limit: 120,
  keyGenerator: (req) => req.scope,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Please slow down and retry in a minute.' },
})
const writes = rateLimit({
  windowMs: lifetime * 1000,
  limit: 300,
  keyGenerator: (req) => req.scope,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Demo activity limit reached. Exit demo to start fresh.',
  },
})
function gate(origin, secure) {
  const url = new URL(origin)
  if (
    url.origin !== origin ||
    url.protocol !== (secure ? 'https:' : 'http:') ||
    (!secure && url.hostname !== '127.0.0.1')
  )
    throw Error('Invalid beta origin')
  return async (req, res) => {
    if (
      (!secure && req.headers.host !== url.host) ||
      (req.headers.origin && req.headers.origin !== origin)
    )
      throw Error('Origin rejected')
    const ticket = parseCookie(req.headers.cookie || '').beta_space
    if (ticket) {
      try {
        const decoded = jwt.verify(ticket, process.env.JWT_SECRET, {
          audience: 'public-beta-space',
          algorithms: ['HS256'],
        })
        if (
          /^[a-f0-9]{64}$/.test(decoded.space) &&
          Number.isSafeInteger(decoded.exp)
        ) {
          req.scope = decoded.space
          req.accessExpires = decoded.exp
        }
      } catch {
        /* Only /api/mode can issue a replacement. */
      }
    }
    if (!res && !req.scope) throw Error('Workspace required')
  }
}
const budgets = () => User.db.collection('beta_creation_budgets')
async function prepare() {
  if (!['unfazed_beta_test', 'unfazed_test'].includes(User.db.name))
    throw Error('Isolated database required')
  await Promise.all(
    [User.collection, Practice.collection, budgets()].map((c) =>
      c.createIndex({ betaExpiresAt: 1 }, { expireAfterSeconds: 0 }),
    ),
  )
}
// Atomic across Render processes. Keep only short-lived aggregate counts.
async function reserveCreation() {
  const bucket = Math.floor(Date.now() / windowMs)
  const result = await budgets().findOneAndUpdate(
    { _id: bucket },
    {
      $inc: { count: 1 },
      $setOnInsert: { betaExpiresAt: new Date((bucket + 2) * windowMs) },
    },
    { upsert: true, returnDocument: 'after', includeResultMetadata: false },
  )
  if (result.count > 100)
    throw Object.assign(
      Error('Demo capacity reached. Try again in 15 minutes.'),
      { public: true, status: 429 },
    )
}
const pending = new Map()
const directory = require('./config/demo.json')
const slugFor = (scope, role) => role + '-' + digest(scope).slice(0, 16)
async function pair(scope, betaExpiresAt) {
  const primary = slugFor(scope, 'therapist')
  const existing = await User.findOne({ space: scope, slug: primary })
  if (existing && (await Practice.exists({ _id: existing.id }))) return
  await reserveCreation()
  const hash = await require('bcryptjs').hash(crypto.randomUUID(), 10)
  async function account(key, name, fields = {}) {
    const slug = slugFor(scope, key)
    return (
      (await User.findOne({ space: scope, slug })) ||
      User.create({
        name,
        role: key === 'client' ? 'client' : 'therapist',
        space: scope,
        betaExpiresAt,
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
      betaExpiresAt,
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
async function ensure({ scope, accessExpires }) {
  if (!scope || !(accessExpires > Date.now() / 1000))
    throw Object.assign(Error('Workspace expired'), {
      public: true,
      status: 403,
    })
  if (!pending.has(scope))
    pending.set(
      scope,
      pair(scope, new Date(accessExpires * 1000)).finally(() =>
        pending.delete(scope),
      ),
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
  await ensure(req)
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
  gate,
  issue,
  traffic,
  writes,
  prepare,
  ensure,
  enter,
  limit,
}
