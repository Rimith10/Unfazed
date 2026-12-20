import Navbar from './components/navbar'
import Hero from './components/hero'
import SearchBar from './components/searchbar'
import HowItWorks from './components/howitworks'
import WhyUnfazed from './components/whyunfazed'
import ForTherapists from './components/fortherapists'
import Wellness from './components/wellness'
import FAQ from './components/FAQ'
import Footer from './components/footer'
import AIAssistant from './components/AIAssistant'

import Portal from './Portal'
function App() {
 if(location.pathname!=='/')return <><Portal/><AIAssistant/></>
  return (
    <>
      <Navbar />

      <main>
        <Hero />
        <SearchBar />
        <HowItWorks />
        <WhyUnfazed />
        <ForTherapists />
        <Wellness />
        <FAQ />
      </main>

      <Footer />
      <AIAssistant />
    </>
  )
}

export default App