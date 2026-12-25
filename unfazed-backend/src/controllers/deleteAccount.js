const { randomUUID } = require('node:crypto')
const bcrypt = require('bcryptjs')
const { logoutTherapist } = require('./authController')

// Always use the authenticated identity.
module.exports = async function deleteAccount(req, res) {
  if (
    req.app.locals.beta ||
    !(req.app.locals.academicRelease || (req.app.locals.privateReview && process.env.NODE_ENV === 'test'))
  )
    return res.sendStatus(403)
  const { User, Practice } = require('../practice')
  const { password, confirm } = req.body
  async function removeAccount(session) {
    const user = await User.findById(req.therapist.id).select('+password_hash +recovery +emailChange').session(session)
    if (
      confirm !== 'on' ||
      typeof password !== 'string' ||
      !user?.isActive ||
      !(await bcrypt.compare(password, user.password_hash))
    )
      throw Object.assign(Error('Confirm deletion with your current password.'),{status:403, public:true})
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
    ).session(session)
    for (const p of practices) {
      const remove = (x) => owner || x.client === id
      p.clients = p.clients.filter((x) => !remove(x))
      p.emailWaiters = p.emailWaiters.filter(x=>!owner && x !== id)
      p.waiters = p.waiters.filter((x) => !owner && x !== id)
      for (const key of ['messages', 'events'])
        p[key] = p[key].filter((x) => !remove(x))
      for (const s of p.sessions.filter(remove)) {
        s.name = 'Former client'
        s.notes = []
        s.meeting = undefined
        s.review = undefined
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
        p.intakeFields = []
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
      phone: undefined,
      recovery: undefined,
      emailChange: undefined,
      sessionVersion: (user.sessionVersion || 0) + 1,
      qualification: '',
      profileImage: '', favourites: [],
      services: [],
      languages: [],
      specializations: [],
    })
    await user.save()
  }
  if (req.app.locals.academicRelease && !req.app.locals.privateReview)
    await User.db.transaction(removeAccount)
  else await removeAccount(null)
  const id = req.therapist.id
  req.app.locals.disconnectUser?.(id)
  return logoutTherapist(req, res)
}
