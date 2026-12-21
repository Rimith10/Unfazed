import { useState, useEffect } from 'react'
import { api } from '../api'
import { path } from './utils'
import { Booking } from './Schedule'
import SearchBar from '../components/searchbar'
export function Directory({ user }) {
  const search = path === 'search'
  const [data, set] = useState(),
    [error, fail] = useState('')
  useEffect(() => {
    api(
      '/profiles' +
        (search
          ? '?' +
            new URLSearchParams([
              ...new URLSearchParams(location.search),
              ['tz', 'Asia/Kolkata'],
            ])
          : '?slug=' + encodeURIComponent(path)),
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
    if (search) return
    let active = true
    const timer = setInterval(() => {
      if (!document.hidden)
        api('/profiles?slug=' + encodeURIComponent(path))
          .then((rows) => {
            if (active) {
              set(rows)
              fail('')
            }
          })
          .catch(() => {})
    }, 20000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [search])
  return (
    <>
      {search && (
        <>
          <h1>Find your therapist</h1>
          <div style={{ paddingTop: 65 }}>
            <SearchBar />
          </div>
          <a href="/search">Reset filters</a>
        </>
      )}
      {(error && (
        <p role="alert">
          {error}{' '}
          <button onClick={() => location.reload()}>Retry search</button>
        </p>
      )) ||
        (!data
          ? 'Searching…'
          : !data.length
            ? 'No matching profiles. Try fewer filters.'
            : data.map((p) => (
                <section key={p.slug}>
                  {search ? <h2>{p.name}</h2> : <h1>{p.name}</h1>}
                  <p>
                    {p.qualification} · {p.languages.join(', ')}
                  </p>
                  <p>{p.bio}</p>
                  <strong>{p.specializations.join(' · ')}</strong>
                  <div className="gridbox">
                    {p.services.map((s) => (
                      <article key={s}>
                        <h3>{s}</h3>₹{p.fee} per session
                      </article>
                    ))}
                  </div>
                  {search ? (
                    <a href={'/' + p.slug}>View practice →</a>
                  ) : (
                    <Booking p={p} user={user} />
                  )}
                </section>
              )))}
    </>
  )
}
