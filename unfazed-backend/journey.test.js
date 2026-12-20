const test=require('node:test'),assert=require('node:assert/strict'),request=require('supertest')
const {start,seed}=require('./sandbox')
test('Unfazed journey',async t=>{
 const {app,close}=await start(process.argv.includes('--mongo'));t.after(close)
 const agent=()=>request.agent(app).set('Origin',process.env.FRONTEND_URL).set('X-Unfazed','1')
 const a=agent(),auth='/api/auth/',post=(path,d)=>a.post(auth+path).send(d)
 const d={name:'Dashboard',role:'therapist',email:'test@example.test',password:require('crypto').randomUUID()}
 await a.get(auth+'me').expect(401)
 await request(app).post(auth+'register').send(d).expect(403)
 await post('register',{...d,password:'short'}).expect(400)
 const otp=(await post('register',d).expect(200)).body.demoCode
 await post('register',d).expect(409)
 await post('send-otp',{}).expect(429)
 await agent().post(auth+'verify-otp').send({otp}).expect(401)
 await post('verify-otp',{otp}).expect(200)
 await post('verify-otp',{otp}).expect(401)
 await post('login',d).expect(200)
 const me=(await a.get(auth+'me').expect(200)).body.therapist
 assert.equal(me.slug,'profile-dashboard')
 assert(!me.profile.password_hash)
 await a.post('/api/profile').send({languages:'English',qualification:'Demo',specializations:'Stress',services:'Support',fee:500,bio:'Demo'}).expect(200)
 await seed()
 for(const [q,n] of [['',6],['language=English',5],['fee=1',1],['fee=2',2],['fee=3',2],['fee=4&language=English',0]])assert.equal((await a.get('/api/profiles?'+q).expect(200)).body.length,n,q)
 const hours={days:'1,2,3,4,5,6,7',start:'09:00',end:'14:00',buffer:10,duration:30}
 await a.post('/api/hours').send(hours).expect(200)
 const c=agent(),client={...d,name:'Demo Client',email:'client@example.test',role:'client'}
 const code=(await c.post(auth+'register').send(client)).body.demoCode
 await c.post(auth+'verify-otp').send({otp:code}).expect(200)
 await c.post(auth+'login').send(client).expect(200)
 await c.post('/api/hours').send(hours).expect(403)
 const profile=async()=> (await c.get('/api/profiles?slug='+me.slug)).body[0]
 const time=(await profile()).times[0]
 const booking={age:31,city:'Demo',concern:'Fictional',history:'None',consent:'on',time,slug:me.slug,service:'Support'}
 await c.post('/api/book').send({...booking,consent:''}).expect(400)
 const book=()=>c.post('/api/book').send(booking)
 assert.deepEqual((await Promise.all([book(),book()])).map(r=>r.status).sort(),[200,409])
 assert(!(await profile()).times.includes(time))
 assert.equal((await c.get('/api/desk')).body[0].sessions.length,1)
 const desk=async()=> (await c.get('/api/desk').expect(200)).body[0]
 const id=(await desk()).sessions[0]._id
 await c.post('/api/checkout').send({id,units:3}).expect(200)
 const pay=(await desk()).payments[0]
 assert.equal(pay.left,2)
 await c.get('/api/invoice/'+pay._id).expect('Content-Type',/pdf/).expect(200)
 for(const type of ['private','shared'])await a.post('/api/notes').send({id,type,format:'Freeform',body:type+'-example'}).expect(200)
 await c.post('/api/notes').send({id}).expect(403)
 assert(!JSON.stringify(await desk()).includes('private-example'))
 assert(JSON.stringify(await desk()).includes('shared-example'))
 await c.post('/api/chat').send({slug:me.slug,body:'Demo message'}).expect(200)
 const messages=(await a.get('/api/chat?slug='+me.slug+'&client='+(await desk()).sessions[0].client)).body
 assert.equal(messages[0].body,'Demo message')
 assert(!JSON.stringify(messages).includes('private-example'))
 await a.get('/api/analytics').expect(403)
 await a.post('/api/notes').send({id,type:'private',format:'SOAP',body:'Test'}).expect(403)
 await a.post('/api/plan').send({plan:'Practice'}).expect(200)
 const stats=(await a.get('/api/analytics').expect(200)).body
 assert.equal(stats.active,1)
 assert.equal(stats.revenue[0].total,1500)
 await post('logout',{}).expect(200)
 await a.get(auth+'me').expect(401)
})