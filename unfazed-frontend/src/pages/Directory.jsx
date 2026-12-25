import { useState, useEffect } from 'react'
import { api } from '../api'
import { path, local } from './utils'
import { zone } from './calendar'
import { Booking } from './Schedule'
import Loading from '../Loading'
import SearchBar from '../components/searchbar'
export function Directory({ user }) {
  const [modified, save] = useState(null)
  const saved = modified ?? user?.favourites ?? []
  const [only, filter] = useState(false)
  const [notice, show] = useState('')
  const client = user?.role === 'client'
  const search = path === 'search'
  const [data, set] = useState(),
    [error, fail] = useState('')
  useEffect(() => {
    const filters = new URLSearchParams(location.search)
    filters.set('tz', zone)
    api(
      '/profiles' +
        (search ? '?' + filters : '?slug=' + encodeURIComponent(path)),
    )
      .then((rows) => {
        set(rows)
        if (!search && rows.length) {
          document.title = rows[0].name + ' · Unfazed'
          for (const [k, v] of Object.entries({
            title: document.title,
            description: rows[0].bio,
          }))
            document.querySelector('[property="og:' + k + '"]').content = v
        }
      })
      .catch((e) => fail(e.message))
  }, [search])
  useEffect(() => {
    if (search || !data) return
    let active = true,
      pending = false
    const timer = setInterval(() => {
      if (document.hidden || pending) return
      pending = true
      api('/profiles?slug=' + encodeURIComponent(path))
        .then((rows) => {
          if (active) {
            set(rows)
            fail('')
          }
        })
        .catch(() => {})
        .finally(() => {
          pending = false
        })
    }, 20000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [search, data])
  return (
    <div className={search ? 'directory' : 'practice-page'}>
      {search && (
        <>
          <header className="directory-heading">
            <h1>Find your therapist</h1>
            <p>
              Explore available practices and choose a session that suits you.
            </p>
          </header>
          <SearchBar />
          {client && (
            <button aria-pressed={only} onClick={() => filter(!only)}>
              {only
                ? 'Show all practices'
                : 'Saved therapists (' + saved.length + ')'}
            </button>
          )}
          <div className="directory-results">
            <h2>
              {data
                ? data.filter((p) => !only || saved.includes(p.slug)).length +
                  ' ' +
                  (data.filter((p) => !only || saved.includes(p.slug))
                    .length === 1
                    ? 'practice'
                    : 'practices')
                : 'Available practices'}
            </h2>
            <a href="/search">Reset filters</a>
          </div>
        </>
      )}
      {notice && <p role="alert">{notice}</p>}
      {error ? (
        <p role="alert">
          {error}{' '}
          <button onClick={() => location.reload()}>Retry search</button>
        </p>
      ) : !data ? (
        <>
          <Loading label="Searching…" />
          <div className="uf-skeleton" aria-hidden="true" />
        </>
      ) : !data.some((p) => !only || saved.includes(p.slug)) ? (
        search ? (
          <section>
            <h2>{only ? 'No saved matches' : 'No matching profiles'}</h2>
            <p>Try fewer filters or save a practice to revisit it later.</p>
            <a href="/search">Browse all practices</a>
          </section>
        ) : (
          <section>
            <h1>404 · Page unavailable</h1>
            <p>
              This page may have moved or the practice is no longer available.
            </p>
            <a href="/">Return home</a> · <a href="/search">Browse practices</a>
          </section>
        )
      ) : (
        <div className={search ? 'directory-grid' : 'practice-layout'}>
          {data
            .filter((p) => !only || saved.includes(p.slug))
            .map((p) => (
              <div className="practice-item" key={p.slug}>
                <section className="practice-card">
                  <header className="practice-heading">
                    {p.profileImage ? (
                      <img
                        className="practice-avatar"
                        style={{ objectFit: 'cover' }}
                        loading="lazy"
                        src={p.profileImage}
                        alt=""
                      />
                    ) : (
                      <span className="practice-avatar" aria-hidden="true">
                        {p.name
                          .replace(/^Dr\.\s*/i, '')
                          .split(/\s+/)
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')}
                      </span>
                    )}
                    <div>
                      {search ? <h2>{p.name}</h2> : <h1>{p.name}</h1>}
                      <small>
                        {p.qualification} · {p.languages.join(', ')}
                      </small>
                    </div>
                  </header>
                  {client && (
                    <button
                      className="save-practice"
                      aria-pressed={saved.includes(p.slug)}
                      onClick={async () => {
                        try {
                          show('')
                          save(
                            await api('/favourite', {
                              slug: p.slug,
                              save: !saved.includes(p.slug),
                            }),
                          )
                        } catch (e) {
                          show(e.message)
                        }
                      }}
                    >
                      {saved.includes(p.slug) ? '♥ Saved' : '♡ Save therapist'}
                    </button>
                  )}
                  <p>{p.bio}</p>
                  <div className="practice-tags">
                    {p.specializations.map((s, i) => (
                      <span key={i}>{s}</span>
                    ))}
                  </div>
                  <p className="practice-services">
                    <strong>Services</strong>
                    <br />
                    {p.services.join(' · ')}
                  </p>
                  <div className="practice-fee">
                    <strong>₹{p.fee}</strong>
                    <span>
                      {' '}
                      / session{p.duration ? ' · ' + p.duration + ' min' : ''}
                    </span>
                  </div>
                  {search && (
                    <>
                      <p className="practice-availability">
                        {p.times?.find((t) => Number(t) > Date.now())
                          ? 'Next available: ' +
                            local(p.times?.find((t) => Number(t) > Date.now()))
                          : p.times
                            ? 'No upcoming availability'
                            : 'Availability shown on profile'}
                      </p>
                      <a href={'/' + p.slug} className="portal-action">
                        View practice →
                      </a>
                    </>
                  )}
                </section>
                {!search && (
                  <section className="booking-card">
                    {user === undefined ? (
                      <Loading label="Checking booking details…" />
                    ) : (
                      <Booking p={p} user={user} />
                    )}
                  </section>
                )}
              </div>
            ))}
        </div>
      )}
    </div>
  )
}
