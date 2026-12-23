const test = require('node:test')
const assert = require('node:assert/strict')
const request = require('supertest')
const { start } = require('./sandbox')

test('Only verified academic therapists can confirm the free Practice upgrade', async t => {
  const { app, close } = await start()
  t.after(close)
  app.locals.demo = false
  const User = require('./src/models/therapist')
  const password = require('crypto').randomUUID()
  const password_hash = await require('bcryptjs').hash(password, 10)
  async function login(role) {
    const email = role + '@example.test'
    await User.create({ name: 'Test User', slug: 'test-' + role, role,
      email, password_hash, isEmailVerified: true })
    const agent = request.agent(app).set('Origin', process.env.FRONTEND_URL).set('X-Unfazed','1')
    await agent.post('/api/auth/login').send({email, password}).expect(200)
    return agent
  }
  const a = await login('therapist')
  const c = await login('client')
  const data = { plan: 'Practice', confirmSimulation: true }
  await a.post('/api/plan').send(data).expect(403)
  app.locals.academicRelease = true
  await c.post('/api/plan').send(data).expect(403)
  await a.post('/api/plan').send({plan: 'Practice'}).expect(400)
  await a.post('/api/plan').send({...data, plan: 'Other'}).expect(400)
  await a.get('/api/analytics').expect(403)
  assert.equal((await a.get('/api/auth/me')).body.therapist.academicUpgrade, true)
  await a.post('/api/plan').send(data).expect(200)
  assert.equal((await a.get('/api/auth/me')).body.therapist.profile.plan, 'Practice')
  await a.get('/api/analytics').expect(200)
})
