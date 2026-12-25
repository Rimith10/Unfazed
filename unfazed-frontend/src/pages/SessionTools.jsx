import { useState, useEffect } from 'react'
import { Video, Star } from 'lucide-react'
import { api } from '../api'
import { Form } from './Form'
import { local } from './utils'

function Stars({rating}) {
  return <span className="review-stars" aria-label={rating+' out of 5'}>{'★'.repeat(rating)}{'☆'.repeat(5-rating)}</span>
}
export function Reviews({sessions}) {
  const reviews=sessions.filter(s=>s.review?.rating).sort((a,b)=>Date.parse(b.review.sent)-Date.parse(a.review.sent))
  const score=reviews.reduce((n,s)=>n+s.review.rating,0)
  return <section>
    <h2>Session reviews</h2>
    {!reviews.length ? <p>Feedback will appear after a client reviews a completed session.</p> : <>
      <h3>{(score/reviews.length).toFixed(1)} / 5 · {reviews.length} {reviews.length===1?'review':'reviews'}</h3>
      {reviews.map(s=><article className="session-card" key={s._id}>
        <Stars rating={s.review.rating}/> <strong>{s.name}</strong>
        <p>{s.review.comment}</p><small>{s.service} · {local(s.time)}</small>
      </article>)}
    </>}
  </section>
}

export function SessionTools({s,therapist}) {
  const [now,clock]=useState(()=>Date.now())
  useEffect(()=>{
    if (s.status!=='confirmed') return
    const end=s.time+s.duration*60000
    if(end-Date.now()>2147483647) return
    const timeout=setTimeout(()=>clock(end),Math.max(0,end-Date.now()))
    return ()=>clearTimeout(timeout)
  },[s.status,s.time,s.duration])
  const [rating,rate]=useState(0)
  const [saved,setSaved]=useState(null)
  const review=s.review?.rating ? s.review : saved
  if(s.status==='completed' && !therapist) return <div className="session-tools">
    {review ? <><strong>Your feedback</strong> <Stars rating={review.rating}/><p>{review.comment}</p></> :
      <Form label="Send feedback" save={async d=>{
        if(!rating) throw Error('Select a rating first.')
        await api('/review',{id:s._id,comment:d.comment,rating:String(rating)})
        setSaved({rating,comment:d.comment})
      }}>
        <strong>How was your session?</strong>
        <div className="rating-pick" role="group" aria-label="Rate this session">
          {[1,2,3,4,5].map(n=><button type="button" key={n} aria-label={n+' out of 5'} aria-pressed={rating===n} onClick={()=>rate(n)}>
            <Star fill={rating>=n?'currentColor':'none'}/>
          </button>)}
        </div>
        <label>Share your experience with your therapist (optional)
          <textarea name="comment" maxLength={1000}/>
        </label>
      </Form>}
  </div>
  if(s.status!=='confirmed'||s.time+s.duration*60000<=now) return null
  return <div className="session-tools">
    {s.meeting ? <a className="portal-action" href={s.meeting} target="_blank" rel="noopener noreferrer"><Video size={18}/> Join session</a> :
      !therapist && <p>Your therapist will share a Google Meet or Zoom link here before your appointment.</p>}
    {therapist && <details open={!s.meeting}>
      <summary>{s.meeting?'Update video link':'Share a video link'}</summary>
      <p>Create a meeting in <a href="https://meet.google.com/" target="_blank" rel="noopener noreferrer">Google Meet</a> or <a href="https://zoom.us/meeting/schedule" target="_blank" rel="noopener noreferrer">Zoom</a>. Paste the participant link below.</p>
      <Form label="Share with client" save={async d=>{
        await api('/meeting',{id:s._id,link:d.link})
        location.reload()
      }}>
        <label>Meeting link<input name="link" type="url" required maxLength={1024} defaultValue={s.meeting||''} placeholder="https://meet.google.com/abc-defg-hij"/></label>
      </Form>
    </details>}
  </div>
}
