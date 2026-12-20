const Therapist = require('../models/therapist')
const crypto = require('crypto')

async function generateSlug(name) {

  let baseSlug = name
    .normalize('NFKD')
    .toLowerCase()
    .trim()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  if (!baseSlug) {
    baseSlug = 'therapist'
  }

  const reservedSlugs = [
    'admin','verify','portal','assets','socket-io',
    'api',
    'login',
    'signup',
    'register',
    'dashboard',
    'profile',
    'settings',
    'pricing',
    'support',
    'search',
    'therapists',
    'client'
  ]

  if (reservedSlugs.includes(baseSlug)) {
    baseSlug = `profile-${baseSlug}`
  }

  let slug = baseSlug

  while (await Therapist.exists({ slug })) {
    const suffix = crypto.randomBytes(3).toString('hex')
    slug = `${baseSlug}-${suffix}`
  }

  return slug
}

module.exports = generateSlug