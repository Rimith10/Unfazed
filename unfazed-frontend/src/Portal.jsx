import {useState,useEffect} from 'react'
import {io} from 'socket.io-client'
import {api,base} from './api'
import SearchBar from './components/searchbar'
import './portal.css'
const path=location.pathname.slice(1)
export function Form({children,save,label='Save'}){
 const [busy,set]=useState(false),[msg,say]=useState('')
 return <form onSubmit={async e=>{e.preventDefault()
 const form=e.currentTarget
 if(busy)return
 set(true);say('')
 try{say(await save(Object.fromEntries(new FormData(form)),form)||'Saved')}
 catch(err){say(err.message)}finally{set(false)}
 }}><fieldset disabled={busy}>{children}<button>{busy?'Working…':label}</button></fieldset><p role="status">{msg} {/upgrade/i.test(msg)&&<a href="/pricing">View plans</a>}</p></form>
}
function Auth(){
 const [step,go]=useState(path==='signup'?'register':path),[hint,set]=useState('')
 const register=step==='register',verify=step==='verify'
 function pending(r){set(r.demoCode?'Local demo inbox · '+r.demoCode:r.message);go('verify')}
 const label=verify?'Verify email':register?'Create account':'Log in'
 return <section style={{maxWidth:500,margin:'4vh auto'}}><h1>{label}</h1><p role="status">{hint}</p>
 <Form key={step} label={label} save={async data=>{
 const r=await api('/auth/'+(verify?'verify-otp':step),data)
 if(r.pending){pending(r);return 'Enter the most recent code.'}
 if(verify){go('login');set(r.message);return}
 location.assign('/dashboard')
 }}>
 {register&&<><label>Full name<input required minLength={2} maxLength={100} name="name"/></label><label>Account type<select name="role"><option value="client">Client</option><option value="therapist">Therapist</option></select></label></>}
 {verify?<label>Six-digit code · expires in 10 minutes<input required name="otp" pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code"/></label>:<><label>Email<input name="email" type="email" required/></label><label>Password · 12 characters minimum<input name="password" type="password" required minLength={12} autoComplete={register?'new-password':'current-password'}/></label></>}
 </Form>
 {verify&&<Form label="Resend after 60 seconds" save={async()=>{pending(await api('/auth/send-otp',{}));return 'Check your inbox.'}}/>}
 <a href={register?'/login':'/register'}>{register?'Already registered? Log in':'Create an account'}</a> · <a href="/login">Resume via login</a></section>
}
function Editor({user}){
 const p=user.profile
 return <section><h2>Practice profile</h2>{p.isProfileComplete&&<a href={'/'+user.slug}>View /{user.slug}</a>}
 <Form label="Publish profile" save={async d=>{await api('/profile',d);location.reload()}}>
 {['qualification','languages','specializations','services','fee'].map(k=><label key={k}>{k==='fee'?'Session fee (₹)':k[0].toUpperCase()+k.slice(1)+(Array.isArray(p[k])?' · separate with commas':'')}<input name={k} required defaultValue={p[k]} type={k==='fee'?'number':'text'} min="1"/></label>)}
 <label>About<textarea name="bio" required maxLength={1500} defaultValue={p.bio}/></label></Form></section>
}
const local=t=>new Date(t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
const clock=n=>[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':')
const reload=()=>location.reload()
function Hours({p}){
 const h=p.hours||{}
 return <section><h2>Weekly hours · India time</h2><Form label="Save hours & reset individual blocks" save={async d=>{await api('/hours',d);reload()}}>
 <label>Weekdays · Monday 1 to Sunday 7<input required name="days" defaultValue={h.days||'1,2,3,4,5'}/></label>
 <div className="gridbox">{['start','end'].map(k=><label key={k}>{k}<input required type="time" name={k} defaultValue={clock(h[k]??(k==='start'?600:1020))}/></label>)}
 <label>Minutes<select name="duration" defaultValue={h.duration||45}>{[30,45,60,90].map(n=><option key={n}>{n}</option>)}</select></label>
 <label>Buffer minutes<input name="buffer" type="number" defaultValue={h.buffer??15} min="0" max="120" required/></label></div>
 <label>Date overrides · one per line<textarea name="overrides" defaultValue={h.overrides} placeholder={'2027-01-01 closed\n2027-01-02 10:00 13:00'}/></label></Form>
 {p.times.length>0&&<Form label="Block slot" save={async d=>{await api('/block',d);reload()}}><label>Open slots · local time<select name="time">{p.times.map(t=><option key={t} value={t}>{local(t)}</option>)}</select></label></Form>}</section>
}
function Booking({p,user}){
 const days=Object.groupBy(p.times,t=>new Date(t).toDateString())
 const [day,choose]=useState(Object.keys(days)[0])
 if(!day)return <p>No available slots in the next six weeks.</p>
 return <><h2>{p.duration} minutes · {Intl.DateTimeFormat().resolvedOptions().timeZone}</h2>
 <div className="gridbox">{Object.keys(days).map(d=><button key={d} aria-pressed={day===d} onClick={()=>choose(d)}>{d}</button>)}</div>
 {user?.role==='client'?<Form label="Confirm booking" save={async d=>{await api('/book',{...d,slug:p.slug});location.assign('/dashboard#billing')}}>
 <label>Time<select key={day} name="time">{days[day].map(t=><option key={t} value={t}>{local(t)}</option>)}</select></label>
 <details open><summary>First visit intake · skip on return visits</summary>
 <label>Age<input name="age" type="number" min="18" max="120"/></label><label>City<input name="city"/></label>
 <label>Presenting concern<textarea name="concern"/></label><label>History<textarea name="history"/></label>
 <label><input type="checkbox" name="consent"/>I consent to sharing this fictional intake with this practice for the demo (v1).</label></details>
 <label>Service<select name="service">{p.services.map(s=><option key={s}>{s}</option>)}</select></label>
 </Form>:<><p>{days[day].map(local).join(' · ')}</p><a href="/login">Log in as a client to book</a></>}</>
}
function Chat({slug,client=''}){
 const [messages,set]=useState([]),[error,fail]=useState('')
 useEffect(()=>{
 let active=true
 const socket=io(new URL(base,location.href).origin,{withCredentials:true,transports:['websocket']})
 const refresh=()=>api('/chat?'+new URLSearchParams({slug,client})).then(rows=>{if(active){set(rows);fail('')}}).catch(e=>fail(e.message))
 socket.on('connect',refresh).on('messages',refresh).on('connect_error',()=>fail('Realtime unavailable. Refresh for updates.'))
 refresh()
 return ()=>{active=false;socket.disconnect()}
 },[slug,client])
 return <details><summary>Practice chat</summary><div role="log">{messages.length?messages.map(m=><p key={m._id}><strong>{m.from}</strong> · {local(m.sent)}<br/>{m.body}</p>):'No messages yet.'}</div>{error}
 <Form label="Send" save={async(d,form)=>{await api('/chat',{...d,slug,client});form.reset();set(await api('/chat?'+new URLSearchParams({slug,client})));return 'Sent'}}><label>Message<input name="body" maxLength={1500} required/></label></Form></details>
}
function Notes({s,edit=false}){
 const [format,set]=useState('Freeform')
 return <>{s.notes.map(n=><div key={n._id}><strong>{n.type} · {n.format} · {local(n.created)}</strong><p>{n.body.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((v,i)=>i%2?(v.startsWith('_')?<em key={i}>{v.slice(1,-1)}</em>:<b key={i}>{v.slice(2,-2)}</b>):v)}</p></div>)}
 {edit&&<details><summary>Write note</summary><Form label="Save note" save={async(d,form)=>{
 if(d.format!=='Freeform')d.body=[...d.format].map(k=>k+' · '+d[k]).join('\n')
 await api('/notes',{...d,id:s._id});form.reset();reload()
 }}>
 <label>Visibility<select name="type"><option>private</option><option>shared</option></select></label>
 <label>Template<select name="format" onChange={e=>set(e.target.value)}><option>Freeform</option><option>SOAP</option><option>DAP</option></select></label>
 {format==='Freeform'?<label>Note · **bold** or _italic_<textarea required name="body" rows="6" maxLength={8000}/></label>:[...format].map(k=><label key={k}>{k}<textarea name={k} required maxLength={1800}/></label>)}
 </Form></details>}</>
}
function Checkout({s,p}){
 if(s.payment||s.status!=='confirmed')return null
 const pending=p.payments.find(x=>x.session===s._id&&x.status==='pending')
 return <Form label={p.demo?'Simulate payment / use credit':'Continue to test checkout'} save={async d=>{
 const r=await api('/checkout',{id:s._id,...d})
 if(r.paid)return reload()
 if(!window.Razorpay)await new Promise((ok,no)=>{const tag=document.createElement('script');tag.src='https://checkout.razorpay.com/v1/checkout.js';tag.onload=ok;tag.onerror=()=>no(Error('Checkout unavailable'));document.head.append(tag)})
 new window.Razorpay({...r,name:'Unfazed · Test',handler:()=>reload()}).open()
 return 'Awaiting signed payment confirmation. Refresh after checkout.'
 }}>
 <label>Advance payment · packages valid 90 days<select name="units">{(pending?[pending.units]:p.sizes).map(n=><option value={n} key={n}>{n} × ₹{s.fee} = ₹{s.fee*n}</option>)}</select></label>
 <label>Or redeem an existing package<select name="credit"><option value="">New payment</option>{p.payments.filter(x=>x.left&&x.rate===s.fee&&Date.parse(x.expiry)>s.time).map(x=><option key={x._id} value={x._id}>{x.left} left · {local(x.expiry)}</option>)}</select></label></Form>
}
function Clients({p}){
 const [query,set]=useState(''),[order,sort]=useState('name')
 const rows=p.clients.map(c=>{
 const history=p.sessions.filter(s=>s.client===c.client).sort((a,b)=>b.time-a.time)
 return {...c,historyRows:history,last:history.find(s=>s.time<=Date.now())?.time||0}
 }).filter(c=>[c.name,c.tags,c.status,c.last?local(c.last):''].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>order==='last'?b.last-a.last:a[order].localeCompare(b[order]))
 return <section><h2>Clients</h2><label>Filter by name, date, status or tags<input type="search" value={query} onChange={e=>set(e.target.value)}/></label><label>Sort by<select onChange={e=>sort(e.target.value)}>{['name','last','status','tags'].map(k=><option key={k}>{k}</option>)}</select></label>
 {!rows.length?'No matching clients':<div style={{overflowX:'auto'}}><table style={{width:'100%',textAlign:'left'}}><thead><tr><th>Name</th><th>Last session</th><th>Status</th><th>Tags</th></tr></thead><tbody>{rows.map(c=><tr key={c.client}><td><a href={'#c'+c.client}>{c.name}</a></td><td>{c.last?local(c.last):'—'}</td><td>{c.status}</td><td>{c.tags}</td></tr>)}</tbody></table></div>}
 {rows.map(c=><article key={c.client} id={'c'+c.client}><h2>{c.name}</h2><Chat slug={p.slug} client={c.client}/><p>{c.city} · Age {c.age}</p><p>Concern · {c.concern}</p><p>History · {c.history}</p><small>Consent {c.consentVersion} · {local(c.consentAt)}</small>
 <Form label="Update client" save={async d=>{await api('/client',{...d,client:c.client});reload()}}><label>Tags<input name="tags" defaultValue={c.tags}/></label><label>Status<select name="status" defaultValue={c.status}><option>active</option><option>archived</option></select></label></Form>
 {c.historyRows.map(s=><div key={s._id}><p>{local(s.time)} · {s.status} · ₹{s.fee} · {s.payment?'Paid':'Unpaid'}</p><Notes s={s}/></div>)}</article>)}</section>
}
function Desk({user}){
 const [rows,set]=useState(),[err,fail]=useState('')
 useEffect(()=>{api('/desk').then(set).catch(e=>fail(e.message))},[])
 if(!rows)return err||'Loading…'
 return <>{!rows.length&&<p>No appointments yet. <a href="/#search">Browse therapists</a></p>}{rows.map(p=><div key={p.slug}>
 <section><h2>Updates · {p.owner}</h2>{p.events.slice().reverse().map(e=><p key={e._id}>{local(e.due)} · {e.title}</p>)}{!user.profile&&<Chat slug={p.slug}/>}</section>
 {user.profile&&<><Hours p={p}/><Clients p={p}/></>}<section><h2>{p.owner} · Appointments</h2>{!p.sessions.length&&'No bookings yet.'}{p.sessions.map(s=><article key={s._id}>{s.name} · {local(s.time)} · {s.service} · {s.status} · ₹{s.fee}
 {s.payment?' · Paid':!user.profile?<Checkout s={s} p={p}/>:' · Unpaid'}
 <Notes s={s} edit={!!user.profile}/>{user.profile&&s.status==='confirmed'&&<Form label="Update session" save={async d=>{await api('/outcome',{...d,id:s._id});reload()}}><label>Outcome<select name="status" required defaultValue=""><option value="">Choose outcome</option><option>completed</option><option>no-show</option><option>cancelled</option></select></label></Form>}</article>)}</section><section><h2 id='billing'>Billing & packages</h2>{!p.payments.length&&'No payments yet.'}{p.payments.map(x=><article key={x._id}>{x.simulation?'Simulation':'Test'} · {x.status} · ₹{x.amount/100} · {x.units} sessions
 {x.paidAt&&x.status==='paid'&&<p>{x.left} credits left until {local(x.expiry)} · <a href={base+'/invoice/'+x._id}>Download invoice</a></p>}</article>)}</section></div>)}</>
}
function Directory({user}){
 const search=path==='search'
 const [data,set]=useState(),[error,fail]=useState('')
 useEffect(()=>{api('/profiles'+(search?'?'+new URLSearchParams([...new URLSearchParams(location.search),['tz',Intl.DateTimeFormat().resolvedOptions().timeZone]]):'?slug='+encodeURIComponent(path))).then(rows=>{
 set(rows);if(!search&&rows.length){document.title=rows[0].name+' · Unfazed';for(const [k,v] of Object.entries({title:document.title,description:rows[0].bio}))document.querySelector('[property="og:'+k+'"]').content=v}
 }).catch(e=>fail(e.message))},[search])
 return <>{search&&<><h1>Find your therapist</h1><div style={{paddingTop:65}}><SearchBar/></div><a href="/search">Reset filters</a></>}
 {error||(!data?'Searching…':!data.length?'No matching profiles. Try fewer filters.':data.map(p=><section key={p.slug}><h1>{p.name}</h1><p>{p.qualification} · {p.languages.join(', ')}</p><p>{p.bio}</p><strong>{p.specializations.join(' · ')}</strong><div className="gridbox">{p.services.map(s=><article key={s}><h2>{s}</h2>₹{p.fee} per session</article>)}</div>
 {search?<a href={'/'+p.slug}>View practice →</a>:<Booking p={p} user={user}/>}</section>))}</>
}
function Plans({user}){
 const [plans,set]=useState([]),[error,fail]=useState('')
 useEffect(()=>{api('/plans').then(set).catch(e=>fail(e.message))},[])
 return <section><h1>Practice plans</h1>{error}<div className="gridbox">{plans.map(p=><article key={p.name}><h2>{p.name}</h2><strong>₹{p.monthly} / month</strong><p>{p.clients} active clients</p>{p.templates&&<p>SOAP & DAP templates</p>}{p.analytics&&<p>Practice analytics</p>}</article>)}</div>
 {user?.profile&&user.demo&&<Form label="Switch demo plan" save={async d=>{await api('/plan',d);location.assign('/dashboard')}}><label>Simulated subscription<select name="plan" defaultValue={user.profile.plan}>{plans.map(p=><option key={p.name}>{p.name}</option>)}</select></label></Form>}</section>
}
function Analytics(){
 const [data,set]=useState(),[message,fail]=useState('')
 useEffect(()=>{api('/analytics').then(set).catch(e=>fail(e.message))},[])
 return <section><h2>Practice analytics</h2>{data?<><p>{data.active} active clients · No-shows {data.noShow===null?'Awaiting outcomes':data.noShow.toFixed(1)+'%'}</p><h2>Monthly revenue · {data.demo?'simulation':'test'}</h2>
 {data.revenue.length?data.revenue.map(r=><p key={r._id}>{r._id} <meter value={r.total} max={Math.max(...data.revenue.map(x=>x.total))}/> ₹{r.total}</p>):'No payments yet.'}</>:message} <a href="/pricing">Compare plans</a></section>
}
function Dashboard({user}){return user?<><h1>{user.name}</h1>{user.profile&&<Analytics/>}<Desk user={user}/>{user.profile&&<Editor user={user}/>}</>:<a href="/login">Log in to continue</a>}
export default function Portal(){
 const [user,set]=useState()
 useEffect(()=>{api('/auth/me').then(r=>set(r.therapist)).catch(()=>set(null))},[])
 return <main className="portal"><nav><a href="/">🌿 Unfazed</a><a href="/#search">Find a Therapist</a>{user?<><a href="/dashboard">Dashboard</a><button onClick={async()=>{await api('/auth/logout',{});location.assign('/')}}>Log out</button></>:<a href="/login">Log in</a>}</nav><small>Student demo · Use fictional details only</small>
 {['login','signup','register','verify'].includes(path)?<Auth/>:user===undefined?'Loading…':path==='pricing'?<Plans user={user}/>:path==='dashboard'?<Dashboard user={user}/>:<Directory user={user}/>}</main>
}