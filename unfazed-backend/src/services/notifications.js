// Each queued item represents a WhatsApp stub. The portal shows due items.
const event = { client: String, session: String, title: String, due: Date }
function notify(p, s, title, due = Date.now()) {
  p.events.push({ client: s.client, session: s.id, title, due: new Date(due) })
}
function booked(p, s) {
  notify(p, s, 'Booking confirmed')
  if (s.time - Date.now() > 86400000)
    notify(p, s, 'Session in 24 hours', s.time - 86400000)
}
function outcome(p, s) {
  p.events = p.events.filter((e) => e.session !== s.id || e.due <= Date.now())
  notify(
    p,
    s,
    s.status === 'completed'
      ? 'Follow-up · check your shared notes'
      : 'Session ' + s.status,
  )
}
module.exports = { notify, event, booked, outcome }
