import picture from '../assets/optimized/hero.webp'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight } from 'lucide-react'

function Hero({ role, academicRelease = false }) {
  const reduceMotion = useReducedMotion()

  return (
    <section className="relative min-h-[85vh] flex items-center overflow-hidden">

      {/* Background Image */}
      <img
        src={picture} alt="" fetchPriority="high"
        className="absolute inset-0 h-full w-full object-cover object-[70%_center] md:object-center"
      />

      {/* Soft overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-ivory/95 via-ivory/60 to-transparent md:from-ivory/75 md:via-ivory/20" />

      {/* Hero Content */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-6 py-24">

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1 }}
          className="max-w-xl"
        >

          <h1 className="text-5xl md:text-7xl font-semibold text-forest leading-[1.12] tracking-tight">
            A calmer mind
            <br />
            starts with a
            <br />
            conversation.
          </h1>

          <p className="mt-7 text-lg md:text-xl text-gray-700 max-w-md leading-relaxed">
            {academicRelease
              ? role === "therapist" ? "Manage your appointments, client messages and practice in one place." : "Explore a simpler way to find therapists and schedule appointments."
              : "Professional, compassionate therapy that fits into your life."}
          </p>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-7 mt-9">

            <a
              href={role==='therapist'?'/dashboard':'#search'}
              className="group flex items-center gap-3 bg-forest text-white px-7 py-4 rounded-full hover:bg-primary hover:-translate-y-1 transition-all duration-300"
            >
              {role==='therapist'?'Manage Practice':'Find a Therapist'}

              <ArrowRight
                size={20}
                className="group-hover:translate-x-1 transition-transform"
              />
            </a>

            {!role && <a
              href="#therapists" 
              className="text-forest font-semibold border-b border-forest pb-1 hover:text-primary transition-colors"
            >
              I'm a Therapist
            </a>}

          </div>
          {academicRelease && (
            <p className="mt-5 max-w-md text-sm text-gray-700">
              Student project · Fictional practice and intake details only. No clinical care or real payments.
            </p>
          )}

        </motion.div>

      </div>

    </section>
  )
}

export default Hero
