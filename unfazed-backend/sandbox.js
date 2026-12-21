// Offline demo only. Keep Mongoose validation and version checks, replace driver calls.
const mongoose = require('mongoose')
const { find, update, aggregate } = require('mingo')
const { serialize, deserialize } = mongoose.mongo.BSON
const clone = (x) => deserialize(serialize({ x })).x
function memory(Model) {
  const rows = [],
    keys = Model.schema
      .indexes()
      .filter(([, o]) => o.unique)
      .map(([k]) => Object.keys(k)[0])
  const match = (q) => find(rows, q).all()
  function add(row) {
    if (
      ['_id', ...keys].some((k) =>
        rows.some((r) => String(r[k]) === String(row[k])),
      )
    )
      throw Object.assign(Error('Duplicate'), { code: 11000 })
    rows.push(row)
  }
  function change(q, u, o = {}) {
    let r = match(q)[0]
    if (!r && o.upsert) {
      r = { ...u.$setOnInsert }
      for (const [k, v] of Object.entries(q))
        if (typeof v !== 'object' || v instanceof mongoose.Types.ObjectId)
          r[k] = v
      r._id ??= new mongoose.Types.ObjectId()
      update(r, clone(u.$set ? { $set: u.$set } : {}))
      add(r)
    } else if (r) {
      const changes = clone(u)
      delete changes.$setOnInsert
      update(r, changes)
    }
    return r ? clone(r) : null
  }
  Object.assign(Model.collection, {
    async insertOne(row) {
      add(clone(row))
      return { insertedId: row._id }
    },
    async findOne(q, o) {
      return this.find(q, o).toArray()[0] || null
    },
    find(q, o = {}) {
      let c = find(rows, q, o.projection)
      if (o.sort) c = c.sort(o.sort)
      return { toArray: () => clone(c.all()) }
    },
    async updateOne(...args) {
      const count = +!!change(...args)
      return { matchedCount: count, modifiedCount: count }
    },
    async findOneAndUpdate(...args) {
      return change(...args)
    },
    async findOneAndDelete(q) {
      const r = match(q)[0]
      if (r) rows.splice(rows.indexOf(r), 1)
      return r || null
    },
    async deleteOne(q) {
      return { deletedCount: +!!(await this.findOneAndDelete(q)) }
    },
    aggregate(p) {
      return { toArray: () => aggregate(clone(rows), p) }
    },
  })
}
async function start(
  real = false,
  origin = 'http://localhost:5173',
  bundled = false,
) {
  const random = () => require('crypto').randomBytes(32).toString('hex')
  Object.assign(process.env, {
    SERVE_UI: String(bundled),
    TRUST_PROXY_HOPS: '0',
    NODE_ENV: 'test',
    JWT_SECRET: random(),
    OTP_SECRET: random(),
    FRONTEND_URL: origin,
  })
  for (const k of [
    'RAZORPAY_KEY_ID',
    'RAZORPAY_KEY_SECRET',
    'RAZORPAY_WEBHOOK_SECRET',
    'EMAIL_PASS',
    'EMAIL_USER',
    'MONGO_URI',
  ])
    delete process.env[k]
  const app = require('./src/app')
  app.locals.demo = true
  app.locals.privateReview = true
  let db
  if (real) {
    const binary = binaryOptions()
    db = await require('mongodb-memory-server-core').MongoMemoryServer.create({
      binary,
    })
    await mongoose.connect(db.getUri('unfazed_test'))
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()))
  } else Object.values(mongoose.models).forEach(memory)
  await require('./src/services/entitlements').configure()
  return {
    app,
    close: async () => {
      if (db) {
        await mongoose.disconnect()
        await db.stop()
      }
    },
  }
}
async function seed() {
  if (
    process.env.NODE_ENV !== 'test' ||
    (mongoose.connection.readyState &&
      mongoose.connection.name !== 'unfazed_test')
  )
    throw Error('Test database only')
  const { User, Practice } = require('./src/practice')
  for (const [i, fee] of [499, 500, 1000, 2000, 2100].entries()) {
    const slug = 'demo-' + i
    if (await User.exists({ slug })) continue
    const user = await User.create({
      slug,
      name: ['Mira Sen', 'Ravi Das', 'Isha Rao', 'Asha Mehta', 'Dev Kumar'][i],
      fee,
      email: slug + '@example.test',
      password_hash: await require('bcryptjs').hash(
        require('crypto').randomUUID(),
        10,
      ),
      isEmailVerified: true,
      isProfileComplete: true,
      languages: [i === 4 ? 'Tamil' : 'English', 'Hindi'],
      services: ['Individual consultation'],
      specializations: ['Life transitions'],
      qualification: 'Fictional practice',
      bio: 'Sample listing for booking practice.',
    })
    const visitor = await User.create({
      role: 'client',
      name: 'Demo Visitor ' + i,
      slug: 'visitor-' + i,
      email: 'sample-visitor-' + i + '@example.test',
      isEmailVerified: true,
      password_hash: user.password_hash,
    })
    await Practice.create({
      _id: user._id,
      clients: [
        {
          name: visitor.name,
          client: visitor.id,
          consentAt: new Date(),
          consentVersion: 'demo-v1',
          status: 'active',
        },
      ],
      sessions: [
        {
          name: visitor.name,
          client: visitor.id,
          time: Date.now() - 86400000,
          fee,
          duration: 45,
          buffer: 15,
          service: 'Individual consultation',
          status: 'completed',
        },
      ],
      hours: {
        days: [1, 2, 3, 4, 5, 6],
        start: 600,
        end: 780,
        duration: 45,
        buffer: 15,
        exceptions: {},
        blocked: [],
      },
    })
  }
}
function binaryOptions() {
  const cached = require('path').join(
    require('os').homedir(),
    '.cache',
    'mongodb-binaries',
    'unfazed-mongod-8.0.12.exe',
  )
  const binary = { version: '8.0.12' }
  if (process.platform === 'win32' && require('fs').existsSync(cached))
    binary.systemBinary = cached
  return binary
}
module.exports = { start, seed, binaryOptions }
const bundled = process.argv.includes('--bundled')
if (require.main === module)
  start(
    process.argv.includes('--mongo'),
    bundled ? 'http://127.0.0.1:5274' : undefined,
    bundled,
  ).then(async ({ app }) => {
    await seed()
    require('./src/realtime')(
      app,
      bundled ? 5274 : 5000,
      bundled ? '127.0.0.1' : 'localhost',
    ).on('listening', () =>
      console.log(
        bundled
          ? 'Local demo ready at http://127.0.0.1:5274'
          : 'Local demo ready',
      ),
    )
  })
