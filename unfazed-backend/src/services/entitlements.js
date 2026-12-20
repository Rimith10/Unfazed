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
const defaults = [
  {
    name: 'Starter',
    clients: 3,
    templates: false,
    analytics: false,
    monthly: 0,
  },
  {
    name: 'Practice',
    clients: 100,
    templates: true,
    analytics: true,
    monthly: 799,
  },
]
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
