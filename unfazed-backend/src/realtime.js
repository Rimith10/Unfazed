const { Server } = require('socket.io')
const { parseCookie } = require('cookie')
const protect = require('./middleware/authMiddleware')
module.exports = function listen(app, port, host) {
  const server = require('http').createServer(app)
  const io = new Server(server, {
    cors: { origin: process.env.FRONTEND_URL, credentials: true },
    allowRequest: (req, cb) =>
      cb(null, req.headers.origin === process.env.FRONTEND_URL),
  })
  io.use(async (socket, next) => {
    const req = { cookies: parseCookie(socket.handshake.headers.cookie || '') }
    const deny = () => next(new Error('Login required'))
    await protect(req, { status: () => ({ json: deny }) }, (err) => {
      if (err) return deny()
      socket.data.uid = req.therapist.id
      next()
    })
  })
  io.on('connection', (s) => s.join(s.data.uid))
  // Invalidation only. Fetch content via authenticated, filtered HTTP.
  app.locals.typing = (to, slug, client) =>
    io.to(to).emit('typing', { slug, client })
  app.locals.changed = (...ids) => io.to(ids).emit('messages')
  return server.listen(port, host)
}
