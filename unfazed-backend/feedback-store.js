// Dedicated, authenticated MongoDB bound only to loopback. No dotenv or Atlas.
const { MongoMemoryServer } = require('mongodb-memory-server-core')
const mongoose = require('mongoose')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { randomBytes } = require('node:crypto')
const { model } = require('./src/feedback')
const home = path.join(
  process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'),
  'UnfazedBeta',
)
const db = 'unfazed_feedback_test'
async function store(binary, root = home, review = false) {
  const dir = path.join(root, 'feedback')
  const key = path.join(root, 'local.key')
  const locator = path.join(root, 'port')
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  if (!fs.existsSync(key)) {
    if (review || fs.readdirSync(dir).length)
      throw Error('Feedback key unavailable')
    fs.writeFileSync(key, randomBytes(32).toString('hex'), {
      flag: 'wx',
      mode: 0o600,
    })
  }
  const pass = fs.readFileSync(key, 'utf8')
  const username = 'feedbackOwner'
  async function connect(port) {
    if (!Number.isInteger(port) || port < 1024 || port > 65535)
      throw Error('Invalid local port')
    const conn = mongoose.createConnection(
      'mongodb://127.0.0.1:' + port + '/' + db,
      {
        user: username,
        pass,
        authSource: 'admin',
        directConnection: true,
        serverSelectionTimeoutMS: 2500,
        autoIndex: false,
        autoCreate: false,
      },
    )
    try {
      await conn.asPromise()
      await conn.db.command({ ping: 1 })
      return conn
    } catch (e) {
      await conn.close()
      throw e
    }
  }
  let server, conn
  if (review && fs.existsSync(locator)) {
    try {
      conn = await connect(Number(fs.readFileSync(locator, 'utf8')))
    } catch {}
  }
  if (!conn) {
    server = await MongoMemoryServer.create({
      binary,
      instance: { ip: '127.0.0.1', dbPath: dir, storageEngine: 'wiredTiger' },
      auth: { enable: true, customRootName: username, customRootPwd: pass },
    })
    try {
      conn = await connect(server.instanceInfo.port)
      fs.writeFileSync(locator, String(server.instanceInfo.port), {
        mode: 0o600,
      })
    } catch (e) {
      await server.stop({ doCleanup: false })
      throw e
    }
  }
  const Feedback = model(conn)
  return {
    Feedback,
    close: async () => {
      // The Windows test process manager can terminate mongod without a graceful
      // shutdown. Flush only the dedicated server owned by this process.
      try {
        if (server) await conn.db.admin().command({ fsync: 1 })
      } finally {
        await conn.close()
        if (server) await server.stop({ doCleanup: false })
      }
    },
  }
}
module.exports = { store }
if (require.main === module)
  (async () => {
    const { Feedback, close } = await store(
      require('./sandbox').binaryOptions(),
      home,
      true,
    )
    try {
      const rows = await Feedback.find({}, { _id: 0 })
        .sort({ createdAt: -1 })
        .lean()
      console.log(rows.length + ' beta responses')
      for (const item of rows)
        console.log(
          JSON.stringify(item).replace(/[\u0080-\u009f\u202a-\u202e]/g, ''),
        )
    } finally {
      await close()
    }
  })().catch(() => {
    console.error(
      'Feedback unavailable. Start the beta server under the original Windows account.',
    )
    process.exitCode = 1
  })
