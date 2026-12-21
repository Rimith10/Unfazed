// Only the isolated sandbox is reachable here. Never load dotenv or production DB config.
const { start, binaryOptions } = require('./sandbox')
const { store } = require('./feedback-store')
async function launch({
  origin = 'http://127.0.0.1:5280',
  folder,
  port = 5280,
  tls,
} = {}) {
  const { app, close } = await start(true, origin, true)
  const { gate } = require('./src/beta')
  const authorize = gate(origin, origin.startsWith('https:'))
  await require('./src/beta').prepare()
  const database = await store(binaryOptions(), folder)
  app.locals.feedback = database.Feedback
  app.locals.beta = true
  app.locals.authorize = authorize
  const server = require('./src/realtime')(app, port, '127.0.0.1', tls)
  return {
    app,
    server,
    stop: async () => {
      server.close()
      server.closeAllConnections()
      await database.close()
      await close()
    },
  }
}
module.exports = { launch }
if (require.main === module)
  (async () => {
    const { stop, server } = await launch()
    server.on('listening', () =>
      console.log('Private local beta ready at http://127.0.0.1:5280'),
    )
    let stopping = false
    for (const signal of ['SIGINT', 'SIGTERM'])
      process.on(signal, async () => {
        if (stopping) return
        stopping = true
        await stop()
        process.exit(0)
      })
  })().catch(() => {
    console.error(
      'Beta startup failed. Check build, local MongoDB, the feedback store and port 5280.',
    )
    process.exit(1)
  })
