import { useState, useId } from 'react'
import { Eye, EyeOff } from 'lucide-react'
export function Password({label='Current password',...props}) {
  const [visible,set] = useState(false)
  const id=useId()
  const Icon=visible ? EyeOff : Eye
  return <div className="password-row">
    <label htmlFor={id}>{label}</label>
    <div>
      <input id={id} name="password" required autoComplete="current-password" {...props} type={visible?'text':'password'}/>
      <button type="button" aria-controls={id} aria-label={(visible?'Hide ':'Show ')+label.toLowerCase()} onClick={()=>set(!visible)}><Icon size={19}/></button>
    </div>
  </div>
}
