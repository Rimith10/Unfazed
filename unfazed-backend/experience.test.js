const test = require('node:test')
const assert = require('node:assert/strict')
const request = require('supertest')
const bcrypt = require('bcryptjs')
test('Private appointments, simulation, single feedback, account verification and deletion',async t=>{
  const mail=require.resolve('./src/services/emailService')
  require(mail)
  const inbox=[]
  t.mock.method(require.cache[mail],'exports',async msg=>inbox.push(msg))
  const {app,close}=await require('./sandbox').start()
  t.after(close)
  app.locals.academicRelease=true
  app.locals.demo=false
  const {User,Practice}=require('./src/practice')
  const {slots,parse}=require('./src/schedule')
  const password=require('node:crypto').randomUUID()
  const password_hash=await bcrypt.hash(password,10)
  const agents=[]
  const people=[]
  for (const slug of ['owner','client','guest','other']) {
    const role=['owner','other'].includes(slug)?'therapist':'client'
    const email=slug+'@example.test'
    people.push(await User.create({name:slug,slug,email,role,password_hash,isActive:true,isEmailVerified:true,isProfileComplete:true,services:['Support'],fee:500}))
    const a=request.agent(app).set('Origin',process.env.FRONTEND_URL).set('X-Unfazed','1')
    await a.post('/api/auth/login').send({email,password}).expect(200)
    agents.push(a)
  }
  const [owner,c,guest,other]=agents
  const hours=parse({days:'1,2,3,4,5,6,7',start:'09:00',end:'14:00',duration:30,buffer:10},assert)
  const p=new Practice({_id:people[0]._id,hours})
  p.sessions.push({name:'Client',client:people[1].id,service:'Support',status:'reserved',fee:500,duration:30,buffer:10,time:slots(p)[3],holdUntil:Date.now()+900000})
  const id=p.sessions[0].id
  p.payments.push({client:people[1].id,session:id,order:'test-pending',status:'pending',units:1,amount:50000})
  await p.save()
  const link='https://meet.google.com/abc-defg-hij'
  const post=(a,path,data)=>a.post('/api/'+path).send({id,...data})
  await post(owner,'meeting',{link}).expect(409)
  await post(c,'checkout',{units:1,simulate:true}).expect(200)
  await post(c,'checkout',{units:1,simulate:true}).expect(403)
  const desk=async a=>(await a.get('/api/desk').expect(200)).body
  const payments=(await desk(c))[0].payments
  assert.equal(payments[0].status,'cancelled')
  assert.equal(payments[1].simulation,true)
  assert.equal(payments[1].status,'paid')
  await c.get('/api/invoice/'+payments[1]._id).expect('Content-Type',/pdf/).expect(200)
  await post(c,'meeting',{link}).expect(403)
  await post(other,'meeting',{link}).expect(409)
  await post(owner,'meeting',{link:'https://zoom.us.example.com/j/123456789'}).expect(400)
  await post(owner,'meeting',{link}).expect(200)
  assert.equal((await desk(c))[0].sessions[0].meeting,link)
  assert(!JSON.stringify(await desk(guest)).includes(link))
  const review={rating:'5',comment:'Great experience'}
  await post(c,'review',review).expect(403)
  const booked=await Practice.findById(p.id)
  booked.sessions[0].time=Date.now()-3600000
  await booked.save()
  await post(owner,'outcome',{status:'completed'}).expect(200)
  await post(guest,'review',review).expect(403)
  await post(c,'review',{rating:'6'}).expect(400)
  await post(c,'review',review).expect(200)
  await post(c,'review',review).expect(409)
  assert.equal((await desk(owner))[0].sessions[0].review.rating,5)
  assert(!(await desk(c))[0].sessions[0].meeting)
  await post(c,'auth/settings',{password,name:'Test Client',phone:'+919999999999'}).expect(200)
  assert.equal((await c.get('/api/auth/me')).body.therapist.phone,'+919999999999')
  const email='changed@example.test'
  await post(c,'auth/email-code',{email,password}).expect(200)
  const otp=inbox.at(-1).text.match(/\d{6}/)[0]
  await post(c,'auth/email-change',{email:'wrong@example.test',otp}).expect(400)
  await post(c,'auth/email-change',{email,otp}).expect(200)
  await c.get('/api/auth/me').expect(401)
  await post(c,'auth/login',{email,password}).expect(200)
  const newPassword=require('node:crypto').randomUUID()
  await post(c,'auth/settings',{password,newPassword}).expect(200)
  await post(c,'auth/login',{email,password:newPassword}).expect(200)
  await post(c,'auth/delete',{password:newPassword,confirm:'on'}).expect(200)
  await c.get('/api/auth/me').expect(401)
})
