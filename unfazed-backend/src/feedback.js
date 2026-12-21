const mongoose = require('mongoose')
const { rateLimit, ipKeyGenerator } = require('express-rate-limit')
const categories = ['Bug report', 'Feature suggestion', 'Design feedback']
const schema = new mongoose.Schema(
  {
    name: { type: String, maxlength: 60 },
    rating: { type: Number, min: 1, max: 5, required: true },
    category: { type: String, enum: categories, required: true },
    description: {
      type: String,
      minlength: 5,
      maxlength: 2000,
      required: true,
    },
    page: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  {
    versionKey: false,
    collection: 'feedback',
    writeConcern: { w: 'majority', j: true },
  },
)
function model(connection) {
  return connection.model('BetaFeedback', schema)
}
const limit = rateLimit({
  keyGenerator: (req) => req.scope || ipKeyGenerator(req.ip),
  windowMs: 15 * 60000,
  limit: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Feedback limit reached. Please try again in 15 minutes.',
  },
})
function pageFor(value) {
  if (typeof value !== 'string' || value.length > 2048) return null
  try {
    const page = new URL(value)
    if (
      page.origin !== process.env.FRONTEND_URL ||
      page.username ||
      page.password
    )
      return null
    // No query strings, fragments, client identifiers or personal profile slugs.
    const safe = [
      '/',
      '/login',
      '/dashboard',
      '/pricing',
      '/register',
      '/signup',
      '/verify',
      '/search',
    ]
    const route = safe.includes(page.pathname) ? page.pathname : '/profile'
    return page.origin + route
  } catch {
    return null
  }
}
async function submit(req, res) {
  const Feedback = req.app.locals.feedback
  if (!Feedback)
    return res
      .status(503)
      .json({ message: 'Feedback is available on the dedicated beta server.' })
  const { name = '', rating, category, description, page } = req.body
  const url = pageFor(page)
  const clean = (s) =>
    typeof s === 'string' &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s)
  if (
    !clean(name) ||
    name.length > 60 ||
    /[\r\n]/.test(name) ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    !categories.includes(category) ||
    !clean(description) ||
    description.trim().length < 5 ||
    description.length > 2000 ||
    !url ||
    Object.keys(req.body).some(
      (k) => !['name', 'rating', 'category', 'description', 'page'].includes(k),
    )
  )
    return res
      .status(400)
      .json({
        message: 'Choose a rating and category, and enter 5–2,000 characters.',
      })
  if (
    /https?:\/\/|[\w.+-]+@[\w.-]+\.|(?:\d[ -]?){10,}/i.test(
      name + ' ' + description,
    )
  )
    return res
      .status(400)
      .json({
        message:
          'Please remove links, email addresses and long numbers before sending.',
      })
  await Feedback.create({
    name: name.trim(),
    category,
    rating,
    description: description.trim(),
    page: url,
  })
  res.status(201).json({ success: true })
}
module.exports = { model, limit, submit }
