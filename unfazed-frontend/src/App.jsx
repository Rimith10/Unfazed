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
import AIAssistant from './components/AIAssistant'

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
  if (!mode)
    return (
      <p className="p-6" role="status">
        Opening Unfazed…
      </p>
    )
  if (mode.unavailable)
    return (
      <main className="portal">
        <p role="alert">
          {mode.reason ||
            'We couldn’t connect to Unfazed. Please retry in a moment.'}
        </p>
        <button onClick={() => location.reload()}>Retry</button>
      </main>
    )
  const notice = mode.simulation ? <BetaIntro compact={!mode.beta} /> : null
  if (location.pathname !== '/')
    return (
      <div className="portal-frame">
        <div className="portal-scroll">
          {notice}
          <Suspense fallback={<p role="status">Loading…</p>}>
            <Portal beta={mode.beta} />
          </Suspense>
        </div>
        <AIAssistant feedback={mode.feedback} />
      </div>
    )
  return (
    <>
      <Navbar beta={mode.beta} />
      {notice}

      <main>
        <Hero academicRelease={mode.academicRelease} />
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
      <AIAssistant feedback={mode.feedback} />
    </>
  )
}

export default App
