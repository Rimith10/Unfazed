import { api } from '../api'

import { Form } from './Form'
export function Editor({ user }) {
  const p = user.profile
  return (
    <section>
      <h2 id="profile">Practice profile</h2>
      {p.isProfileComplete && <a href={'/' + user.slug}>View /{user.slug}</a>}
      <Form
        label="Publish profile"
        save={async (d) => {
          await api('/profile', d)
          location.reload()
        }}
      >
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
