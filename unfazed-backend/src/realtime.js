const { Server } = require('socket.io')
const { parseCookie } = require('cookie')
const protect = require('./middleware/authMiddleware')
module.exports = function listen(app, port, host, tls) {
  const server = tls
    ? require('https').createServer(tls, app)
    : require('http').createServer(app)
  const io = new Server(server, {
    cors: { origin: process.env.FRONTEND_URL, credentials: true },
    allowRequest: (req, cb) =>
      cb(null, req.headers.origin === process.env.FRONTEND_URL),
  })
  io.use(async (socket, next) => {
    const deny = () => next(new Error('Login required'))
    try {
      const jwt = require('jsonwebtoken')
      const grant = socket.handshake.auth?.ticket
      if (grant) {
        const token = jwt.verify(grant, process.env.JWT_SECRET, {
          audience: 'chat-only',
          algorithms: ['HS256'],
        })
        if (
          token.until <= Date.now() / 1000 ||
          (app.locals.beta && !/^[a-f0-9]{64}$/.test(token.scope || ''))
        )
          return deny()
        const user = await require('./models/therapist').findOne({
          _id: token.id,
          role: token.role,
          isActive: true,
          isEmailVerified: true,
          ...(token.scope ? { space: token.scope } : {}),
        })
        if (!user || (token.version ?? 0) !== (user.sessionVersion ?? 0)) return deny()
        if (token.sid && !await require('./services/sessions').active(token.sid, user.id)) return deny()
        socket.data.sid = token.sid
        socket.data.uid = user.id
        socket.data.until = token.until
        return next()
      }
      await app.locals.authorize?.(socket.request)
      const req = {
        scope: socket.request.scope,
        cookies: parseCookie(socket.handshake.headers.cookie || ''),
      }
      await protect(req, { status: () => ({ json: deny }) }, (err) => {
        if (err) return deny()
        socket.data.sid = req.sessionId
        socket.data.uid = req.therapist.id
        socket.data.until = Math.min(
          req.sessionUntil || jwt.decode(req.cookies.unfazed_token).exp,
          socket.request.accessExpires || Infinity,
        )
        next()
      })
    } catch {
      return deny()
    }
  })
  io.on('connection', (s) => {
    s.join(s.data.uid)
    if (s.data.sid) s.join('session:' + s.data.sid)
    let timer
    function expire() {
      const remaining = s.data.until * 1000 - Date.now()
      if (remaining <= 0) return s.disconnect(true)
      timer = setTimeout(expire, Math.min(remaining, 2147483647))
      timer.unref()
    }
    expire()
    s.once('disconnect', () => clearTimeout(timer))
  })
  // Invalidation only. Fetch content via authenticated, filtered HTTP.
  app.locals.disconnectSession = sid => io.in('session:' + sid).disconnectSockets(true)
  app.locals.disconnectUser = id => io.in(id).disconnectSockets(true)
  app.locals.typing = (to, slug, client) =>
    io.to(to).emit('typing', { slug, client })
  app.locals.changed = (...ids) => io.to(ids).emit('messages')
  return server.listen(port, host)
}

