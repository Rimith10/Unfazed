const path = require('node:path')
const fs = require('node:fs')
const User = require('./models/therapist')
const escape = (s) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
module.exports = (app) => {
  const root = path.resolve(__dirname, '../../unfazed-frontend/dist')
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  app.use(require('express').static(root))
  app.get('/:slug', async (req, res, next) => {
    const slug = req.params.slug
    if (slug === 'api' || !/^[-a-z0-9]+$/.test(slug)) return next()
    const u = await User.findOne({
      slug,
      ...(app.locals.beta ? { space: req.scope || 'unassigned' } : {}),
      role: 'therapist',
      isEmailVerified: true,
      isProfileComplete: true,
      isActive: true,
    })
    let page = html.replace(
      'content="/images/hero.png"',
      'content="' + process.env.FRONTEND_URL + '/images/hero.png"',
    )
    if (u)
      page = page
        .replaceAll('Unfazed · Serenity', () => escape(u.name) + ' · Unfazed')
        .replace('Explore practices and find an appointment.', () =>
          escape(u.bio.slice(0, 200)),
        )
    res.type('html').send(page)
  })
}
