import {useState,useEffect} from 'react'
import {api} from './api'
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
 }}><fieldset disabled={busy}>{children}<button>{busy?'Working…':label}</button></fieldset><p role="status">{msg}</p></form>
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
function Directory({user}){
 const search=path==='search'
 const [data,set]=useState(),[error,fail]=useState('')
 useEffect(()=>{api('/profiles'+(search?location.search:'?slug='+encodeURIComponent(path))).then(rows=>{
 set(rows);if(!search&&rows.length){document.title=rows[0].name+' · Unfazed';for(const [k,v] of Object.entries({title:document.title,description:rows[0].bio}))document.querySelector('[property="og:'+k+'"]').content=v}
 }).catch(e=>fail(e.message))},[search])
 return <>{search&&<><h1>Find your therapist</h1><div style={{paddingTop:65}}><SearchBar/></div><a href="/search">Reset filters</a></>}
 {error||(!data?'Searching…':!data.length?'No matching profiles. Try fewer filters.':data.map(p=><section key={p.slug}><h1>{p.name}</h1><p>{p.qualification} · {p.languages.join(', ')}</p><p>{p.bio}</p><strong>{p.specializations.join(' · ')}</strong><div className="gridbox">{p.services.map(s=><article key={s}><h2>{s}</h2>₹{p.fee} per session</article>)}</div>
 {search?<a href={'/'+p.slug}>View practice →</a>:null}</section>))}</>
}
function Dashboard({user}){return user?<><h1>{user.name}</h1>{user.profile&&<Editor user={user}/>}</>:<a href="/login">Log in to continue</a>}
export default function Portal(){
 const [user,set]=useState()
 useEffect(()=>{api('/auth/me').then(r=>set(r.therapist)).catch(()=>set(null))},[])
 return <main className="portal"><nav><a href="/">🌿 Unfazed</a><a href="/#search">Find a Therapist</a>{user?<><a href="/dashboard">Dashboard</a><button onClick={async()=>{await api('/auth/logout',{});location.assign('/')}}>Log out</button></>:<a href="/login">Log in</a>}</nav><small>Student demo · Use fictional details only</small>
 {['login','signup','register','verify'].includes(path)?<Auth/>:user===undefined?'Loading…':path==='dashboard'?<Dashboard user={user}/>:<Directory user={user}/>}</main>
}