const sendEmail = require('./emailService')
const live = {isActive:true,isEmailVerified:true}
function message(e,s) {
  if (e.title === 'Session in 24 hours')
    return s?.status === 'confirmed' && s.time > Date.now() ? 'You have an upcoming appointment. Check your dashboard for the current time.' : null
  if (e.title === 'Booking confirmed') return s?.status === 'confirmed' ? 'Your booking is confirmed.' : null
  if (e.title.startsWith('Payment recorded')) return 'A test payment was recorded. No real money was collected.'
  if (e.title.startsWith('Follow-up')) return 'Your appointment is complete. Check your dashboard for updates.'
  if (e.title === 'Session cancelled') return 'Your appointment was cancelled.'
  if (e.title.startsWith('A slot opened')) return 'A slot opened. Check current availability before booking.'
  return null
}
async function deliver({User},p,e,send=sendEmail) {
  const body = message(e,p.sessions.id(e.session))
  if (!body || !await User.exists({...live,_id:p._id,role:'therapist',isProfileComplete:true})) return 'skipped'
  const client = await User.findOne({...live,_id:e.client,role:'client'}).select('email')
  if (!client) return 'skipped'
  await send({to:client.email, subject:'Unfazed · Account update',
    text:body+'\n'+process.env.FRONTEND_URL+'/dashboard\nUnfazed student project'})
  return 'sent'
}
async function tick(models, send = sendEmail) {
  const {Practice,openings} = models
  // Saving a versioned practice claims a job before contacting Brevo.
  // A failed or interrupted worker releases its lease after five minutes.
  const waiting = Practice.find({'waiters.0':{$exists:true}}).select('-payments -messages -clients')
  for await (const p of waiting) {
    openings(p)
    if (p.isModified()) await p.save()
  }
  for(let i=0;i<20;i++) {
    const now = new Date()
    const p = await Practice.findOne({events:{$elemMatch:{mailStatus:'queued',retryAt:{$lte:now}}}})
      .select('events sessions._id sessions.status sessions.time __v')
    if (!p) break
    const e = p.events.find(x=>x.mailStatus==='queued' && x.retryAt<=now)
    if (!e) break
    if (e.attempts>=3) {
      e.mailStatus='failed'
      await p.save()
      continue
    }
    e.attempts++
    e.retryAt = new Date(Date.now()+300000)
    await p.save()
    let status
    try { status = await deliver(models,p,e,send) }
    catch {
      console.warn('Unfazed notification delivery unavailable')
      continue
    }
    await Practice.updateOne({_id:p._id,events:{$elemMatch:{_id:e._id,mailStatus:'queued',attempts:e.attempts}}},
      {$set:{'events.$.mailStatus':status},$inc:{__v:1}})
  }
}
function start(models) {
  let busy=false
  const timer=setInterval(async ()=>{
    if (busy) return
    busy=true
    try { await tick(models) }
    catch { console.warn('Unfazed notification scan deferred') }
    finally { busy=false }
  },60000)
  timer.unref()
  return ()=>clearInterval(timer)
}
module.exports = {start,deliver,tick}
