import Navbar from './components/navbar'
import Hero from './components/hero'
import SearchBar from './components/searchbar'
import HowItWorks from './components/howitworks'
import WhyUnfazed from './components/whyunfazed'
import { lazy, Suspense } from 'react'
import Wellness from './components/wellness'
import FAQ from './components/FAQ'
import Footer from './components/footer'
import AIAssistant from './components/AIAssistant'

const Portal = lazy(() => import('./Portal'))
const ForTherapists = lazy(() => import('./components/fortherapists'))
function App() {
  if (location.pathname !== '/')
    return (
      <>
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Portal />
        </Suspense>
        <AIAssistant />
      </>
    )
  return (
    <>
      <Navbar />

      <main>
        <Hero />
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
      <AIAssistant />
    </>
  )
}

export default App
