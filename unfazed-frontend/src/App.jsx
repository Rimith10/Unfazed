import Navbar from './components/Navbar'
import Hero from './components/Hero'
import SearchBar from './components/SearchBar'
import HowItWorks from './components/HowItWorks'
import WhyUnfazed from './components/WhyUnfazed'
import ForTherapists from './components/ForTherapists'
import Wellness from './components/Wellness'
import FAQ from './components/FAQ'
import Footer from './components/Footer'
import AIAssistant from './components/AIAssistant'

function App() {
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