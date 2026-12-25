export const path = location.pathname.slice(1)
export const local = (t, timeZone) =>
  new Date(t).toLocaleString('en-IN', {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'long',
  })
export const clock = (n) =>
  [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, '0')).join(':')
export const reload = () => location.reload()
