import { useEffect, useState } from 'react'

export default function Loading({ label = 'Loading Unfazed…' }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 5000)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div role="status" className="loading-card">
      {slow ? 'Still connecting. The first visit can take a little longer.' : label}
      <div aria-hidden="true"><span /><span /><span /></div>
    </div>
  )
}
