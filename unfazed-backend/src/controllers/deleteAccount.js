const { randomUUID } = require('node:crypto')
const bcrypt = require('bcryptjs')
const { logoutTherapist } = require('./authController')

// Only mounted for use by isolated sandbox accounts. Never accept a target ID.
module.exports = async function deleteAccount(req, res) {
  if (
    !req.app.locals.privateReview ||
    req.app.locals.beta ||
    process.env.NODE_ENV !== 'test'
  )
    return res.sendStatus(403)
  const { User, Practice } = require('../practice')
  const user = await User.findById(req.therapist.id).select('+password_hash')
  const { password, confirm } = req.body
  if (
    confirm !== 'on' ||
    typeof password !== 'string' ||
    !user?.isActive ||
    !(await bcrypt.compare(password, user.password_hash))
  )
    return res
      .status(403)
      .json({
        message: 'Confirm deletion with your current password.',
        field: 'password',
      })
  const id = user.id,
    owner = user.role === 'therapist'
  const practices = await Practice.find(
    owner
      ? { _id: user._id }
      : {
          $or: [
            { 'clients.client': id },
            { waiters: id },
            { 'events.client': id },
          ],
        },
  )
  for (const p of practices) {
    const remove = (x) => owner || x.client === id
    p.clients = p.clients.filter((x) => !remove(x))
    p.emailWaiters = p.emailWaiters.filter(x=>!owner && x !== id)
    p.waiters = p.waiters.filter((x) => !owner && x !== id)
    for (const key of ['messages', 'events'])
      p[key] = p[key].filter((x) => !remove(x))
    for (const s of p.sessions.filter(remove)) {
      if (!owner) s.name = 'Former client'
      s.notes = []
      if (
        s.status === 'reserved' ||
        (s.status === 'confirmed' && s.time > Date.now())
      )
        s.status = 'cancelled'
    }
    for (const pay of p.payments.filter(remove)) {
      pay.invoicePDF = undefined
      if (pay.status === 'pending') pay.status = 'cancelled'
    }
    if (owner) {
      p.hours = undefined
      p.questions = []
    }
    await p.save()
  }
  const slug = 'deleted-' + randomUUID()
  Object.assign(user, {
    isActive: false,
    isEmailVerified: false,
    isProfileComplete: false,
    name: owner ? 'Former therapist' : 'Former client',
    slug,
    email: slug + '@example.test',
    password_hash: await bcrypt.hash(randomUUID(), 10),
    bio: '',
    qualification: '',
    profileImage: '',
    services: [],
    languages: [],
    specializations: [],
  })
  await user.save()
  req.app.locals.disconnectUser?.(id)
  return logoutTherapist(req, res)
}
