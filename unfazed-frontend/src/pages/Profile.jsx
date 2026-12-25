import { useState } from 'react'
import { api } from '../api'

import { Form } from './Form'
export function Editor({ user }) {
  const p = user.profile
  const [photo, setPhoto] = useState(p.profileImage || '')
  const [error, fail] = useState('')
  async function upload(file) {
    if (!file) return
    try {
      if (
        file.size > 5000000 ||
        !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
      )
        throw Error()
      const img = await createImageBitmap(file)
      const side = Math.min(img.width, img.height)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 192
      canvas
        .getContext('2d')
        .drawImage(
          img,
          (img.width - side) / 2,
          (img.height - side) / 2,
          side,
          side,
          0,
          0,
          192,
          192,
        )
      img.close()
      const jpg = canvas.toDataURL('image/jpeg', 0.72)
      if (jpg.length > 40000) throw Error()
      setPhoto(jpg)
      fail('')
    } catch {
      fail('Choose a smaller JPG, PNG or WebP under 5 MB.')
    }
  }
  const [message, show] = useState('')
  const link = location.origin + '/api/share/' + encodeURIComponent(user.slug)
  return (
    <section>
      <h2 id="profile">Practice profile</h2>
      {p.isProfileComplete && <a href={'/' + user.slug}>View /{user.slug}</a>}
      {p.isProfileComplete && (
        <div>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link)
                show('Sharing link copied')
              } catch {
                show(link)
              }
            }}
          >
            Copy sharing link
          </button>{' '}
          <span role="status">{message}</span>
        </div>
      )}
      <Form
        label="Publish profile"
        save={async (d) => {
          await api('/profile', { ...d, profileImage: photo })
          location.reload()
        }}
      >
        <label>
          Public profile photo
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => upload(e.target.files[0])}
          />
        </label>
        {photo && (
          <div>
            <img
              src={photo}
              width="96"
              height="96"
              style={{ borderRadius: '50%' }}
              alt="Profile preview"
            />
            <button type="button" onClick={() => setPhoto('')}>
              Remove photo
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        {[
          'qualification',
          'languages',
          'specializations',
          'services',
          'fee',
        ].map((k) => (
          <label key={k}>
            {k === 'fee'
              ? 'Session fee (₹)'
              : k[0].toUpperCase() +
                k.slice(1) +
                (Array.isArray(p[k]) ? ' · separate with commas' : '')}
            <input
              name={k}
              required
              defaultValue={p[k]}
              type={k === 'fee' ? 'number' : 'text'}
              min="1"
            />
          </label>
        ))}
        <label>
          About
          <textarea name="bio" required maxLength={1500} defaultValue={p.bio} />
        </label>
      </Form>
    </section>
  )
}
