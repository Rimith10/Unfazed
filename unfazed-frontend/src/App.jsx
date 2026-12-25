import Navbar from './components/navbar'
import Hero from './components/hero'
import SearchBar from './components/searchbar'
import HowItWorks from './components/howitworks'
import WhyUnfazed from './components/whyunfazed'
import { api } from './api'
import { BetaIntro } from './components/Beta'
import { lazy, Suspense, useEffect, useState } from 'react'
import Wellness from './components/wellness'
import FAQ from './components/FAQ'
import Footer from './components/footer'
import Loading from './Loading'
const AIAssistant = lazy(() => import('./components/AIAssistant'))
// Only the dedicated academic deployment can skip waiting for a beta workspace cookie.
const release = location.hostname === 'unfazed-serenity.vercel.app'
const home = location.pathname === '/'

const Portal = lazy(() => import('./Portal'))
const ForTherapists = lazy(() => import('./components/fortherapists'))
function App() {
  const [mode, set] = useState()
  useEffect(() => {
    api('/mode')
      .then(set)
      .catch((error) =>
        set({
          unavailable: true,
          reason: error.cause?.response?.status === 429 ? error.message : '',
        }),
      )
  }, [])
  if (!home && !release && !mode) return <Loading />
  if (!home && mode?.unavailable)
    return (
      <main className="portal">
        <p role="alert">
          {mode.reason ||
            'We couldn’t connect to Unfazed. Please retry in a moment.'}
        </p>
        <button onClick={() => location.reload()}>Retry</button>
      </main>
    )
  const notice = mode?.unavailable ? (
    <p role="alert" className="p-4 text-center">
      Online services are temporarily unavailable.{' '}
      <button onClick={() => location.reload()}>Retry connection</button>
    </p>
  ) : mode?.simulation ? <BetaIntro compact={!mode.beta} /> : null
  const assistant = (
    <Suspense fallback={null}>
      <AIAssistant feedback={mode?.feedback} />
    </Suspense>
  )
  if (!home)
    return (
      <div className="portal-frame">
        <div className="portal-scroll">
          {notice}
          <Suspense fallback={<Loading />}>
            <Portal beta={mode?.beta ?? false} />
          </Suspense>
        </div>
        {assistant}
      </div>
    )
  return (
    <>
      <Navbar beta={mode?.beta} ready={release || !!mode} />
      {notice}

      <main>
        <Hero academicRelease={mode?.academicRelease ?? true} />
        <SearchBar />
        <HowItWorks />
        <WhyUnfazed />
        <Suspense fallback={<div id="therapists" />}>
          <ForTherapists />
        </Suspense>
        <Wellness />
        <FAQ />
      </main>

      <Footer />
      {assistant}
    </>
  )
}

export default App
