function meetingURL(value) {
  if (typeof value !== 'string' || value.length > 1024) return
  let url
  try { url = new URL(value.trim()) } catch { return }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return
  const google = url.hostname === 'meet.google.com' && /^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/i.test(url.pathname)
  const zoom = /^([a-z0-9-]+\.)?zoom\.(us|com)$/.test(url.hostname) && /^\/j\/\d{9,11}\/?$/.test(url.pathname)
  if (!google && !zoom) return
  const pass = url.searchParams.get('pwd')
  url.hash = url.search = ''
  if (zoom && pass) url.searchParams.set('pwd',pass)
  return url.href
}

function register(router, {own, Practice, check, text, notices}) {
  router.post('/meeting', async ({user,body},res)=>{
    const p = await own(user)
    const s = p.sessions.id(text(body.id))
    check(s?.status === 'confirmed' && s.time+s.duration*60000>Date.now(), 'Choose a confirmed, active appointment.',409)
    const link = meetingURL(body.link)
    check(link, 'Paste a Google Meet or Zoom participant link, such as zoom.us/j/123456789.')
    if (s.meeting !== link) {
      notices.notify(p,{client:s.client,id:s.id},s.meeting ? 'Video link updated · see Appointments' : 'Video link ready · see Appointments')
      s.meeting = link
      await p.save()
    }
    res.json({saved:true})
  })
  router.post('/review', async ({user,body},res)=>{
    check(user.role==='client','Client only',403)
    const p = await Practice.findOne({'sessions._id':text(body.id)})
    const s = p?.sessions.id(body.id)
    check(s && s.client===user.id && s.status==='completed','Only your completed sessions are eligible.',403)
    check(!s.review?.rating,'Feedback already submitted.',409)
    check(typeof body.rating==='string' && /^[1-5]$/.test(body.rating),'Select a star rating.')
    s.review = {rating:Number(body.rating),comment:body.comment ? text(body.comment,1000) : '',sent:new Date()}
    await p.save()
    res.json({saved:true})
  })
}
module.exports = { register, meetingURL }
