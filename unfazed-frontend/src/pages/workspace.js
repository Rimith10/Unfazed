export function workspaceView(hash, therapist) {
  const key = hash.replace(/^#/, '')
  if (key === 'appointments' || key.startsWith('agenda-')) return 'appointments'
  if (key === 'billing' || key.startsWith('billing-')) return 'billing'
  if (key === 'messages') return 'messages'
  if (key === 'account') return 'account'
  if (therapist) {
    if (key === 'reviews') return 'reviews'
    if (key === 'clients' || key.startsWith('c')) return 'clients'
    if (key === 'hours') return 'hours'
    if (key === 'profile') return 'profile'
  }
  return 'overview'
}

export const upcoming = (s, now = Date.now()) =>
  (s.status === 'confirmed' && Number(s.time) + (Number(s.duration) || 0) * 60000 > now) ||
  (s.status === 'reserved' && Number(s.time) > now)
