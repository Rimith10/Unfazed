const mongoose = require('mongoose')
const Tier = mongoose.model(
  'SubscriptionTierConfig',
  new mongoose.Schema({
    name: { type: String, unique: true },
    clients: Number,
    templates: Boolean,
    analytics: Boolean,
    monthly: Number,
  }),
)
const defaults = require('../config/tiers.json')
async function configure() {
  for (const d of defaults)
    if (!(await Tier.exists({ name: d.name }))) await Tier.create(d)
}
async function canAccess(therapistId, featureKey, count = 0) {
  const user = await mongoose.model('Therapist').findById(therapistId)
  const config = await Tier.findOne({ name: user.plan || defaults[0].name })
  if (!config) return false
  if (featureKey === 'clients') return count < config.clients
  return config[featureKey] === true
}
module.exports = { Tier, configure, canAccess }
