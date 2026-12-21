import { Choice } from '../Choice'
import { Globe, Wallet, Calendar, Search } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

function SearchBar() {
  const reduceMotion = useReducedMotion()

  return (
    <motion.form
      action="/search"
      id="search"
      initial={reduceMotion ? false : { opacity: 0, y: 25 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 0.4 }}
      className="relative z-20 max-w-6xl mx-auto px-6 -mt-10 mb-20 scroll-mt-28"
    >
      <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-xl border border-black/5 p-5 grid grid-cols-1 md:grid-cols-4 gap-5 items-center">
        {/* Language */}
        <div className="flex items-center gap-3 px-4">
          <Globe size={22} className="text-primary" />

          <Choice
            name="language"
            defaultValue={
              new URLSearchParams(location.search).get('language') || ''
            }
            aria-label="Language"
            className="bg-transparent w-full cursor-pointer text-forest font-medium"
          >
            <option value="">Language</option>
            <option>English</option>
            <option>Hindi</option>
            <option>Kannada</option>
            <option>Tamil</option>
            <option>Telugu</option>
          </Choice>
        </div>

        {/* Session Fee */}
        <div className="flex items-center gap-3 px-4 md:border-l border-gray-200">
          <Wallet size={22} className="text-primary" />

          <Choice
            name="fee"
            defaultValue={new URLSearchParams(location.search).get('fee') || ''}
            aria-label="Session fee"
            className="bg-transparent w-full cursor-pointer text-forest font-medium"
          >
            <option value="">Session Fee</option>
            <option value="1">Under ₹500</option>
            <option value="2">₹500 - ₹999</option>
            <option value="3">₹1000 - ₹2000</option>
            <option value="4">Above ₹2000</option>
          </Choice>
        </div>

        {/* Availability */}
        <div className="flex items-center gap-3 px-4 md:border-l border-gray-200">
          <Calendar size={22} className="text-primary" />

          <Choice
            name="when"
            defaultValue={
              new URLSearchParams(location.search).get('when') || ''
            }
            aria-label="Availability"
            className="bg-transparent w-full cursor-pointer text-forest font-medium"
          >
            <option value="">Availability</option>
            <option>Today</option>
            <option>Tomorrow</option>
            <option>This Week</option>
            <option>Weekends</option>
          </Choice>
        </div>

        {/* Search Button */}
        <button
          type="submit"
          className="flex items-center justify-center gap-3 bg-forest text-white rounded-full px-6 py-4 font-medium transition-all duration-300 disabled:cursor-not-allowed"
        >
          <Search size={20} />
          Search
        </button>
      </div>
    </motion.form>
  )
}

export default SearchBar
