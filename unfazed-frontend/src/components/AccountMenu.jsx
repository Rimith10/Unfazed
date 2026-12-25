import { useRef, useState, useEffect } from 'react'
import { CircleUserRound, Settings, LogOut, LayoutDashboard } from 'lucide-react'
import { api } from '../api'

export default function AccountMenu({user}) {
  const node = useRef(null)
  const [error, fail] = useState('')
  useEffect(() => {
    const close = e => {
      if (!node.current?.contains(e.target) && node.current) node.current.open = false
    }
    document.addEventListener('pointerdown',close)
    return () => document.removeEventListener('pointerdown',close)
  }, [])
  return <details className="account-pop" ref={node} onKeyDown={e=>{
    if(e.key==='Escape'){ node.current.open=false; node.current.querySelector('summary').focus() }
  }}>
    <summary aria-label="Account menu"><CircleUserRound size={27}/></summary>
    <div onClick={e=>{if(e.target.closest('a')) node.current.open=false}}>
      <strong>{user.name}</strong>
      <a href="/dashboard"><LayoutDashboard size={17}/>Dashboard</a>
      <a href={user.profile?'/dashboard#profile':'/dashboard#account'}><CircleUserRound size={17}/>My profile</a>
      <a href="/dashboard#account"><Settings size={17}/>Settings</a>
      <button type="button" onClick={async()=>{
        try { await api('/auth/logout',{}); location.replace('/') } catch(e){fail(e.message)}
      }}><LogOut size={17}/>Log out</button>
      {error && <small role="alert">{error}</small>}
    </div>
  </details>
}
