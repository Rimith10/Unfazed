import picture from '../assets/optimized/wellness.webp'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Leaf } from 'lucide-react'

function Wellness({therapist}) {
  const reduceMotion = useReducedMotion()

  return (
    <section
      id="wellness"
      className="relative overflow-hidden min-h-[550px] flex items-center"
    >

      {/* Background illustration */}

      <img
        src={picture} alt="" loading="lazy"
        className="absolute inset-0 h-full w-full object-cover object-[70%_center] lg:object-center"
      />

      {/* Soft background gradient */}

      <div className="absolute inset-0 bg-gradient-to-r from-ivory via-ivory/75 to-ivory/20 lg:via-ivory/30 lg:to-transparent" />

      {/* Content */}

      <div className="relative z-10 max-w-7xl mx-auto w-full px-6 py-24">

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 35 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.9 }}
          className="max-w-lg"
        >

          <Leaf
            size={36}
            className="text-primary mb-6"
          />

          <h2 className="text-5xl md:text-7xl font-semibold text-forest leading-[1.12]">
            Just take the
            <br />
            first step.
          </h2>

          <p className="text-lg md:text-xl text-gray-600 leading-relaxed mt-7 max-w-sm">
            You don't have to figure everything out
            today. Support, clarity and a calmer you
            are closer than you think.
          </p>

          <a
            href={therapist?'/dashboard#hours':'#search'}
            className="group inline-flex items-center gap-3 bg-forest text-white px-8 py-4 rounded-full mt-9 hover:bg-primary motion-safe:hover:-translate-y-1 transition-all duration-300"
          >
            {therapist?'Manage availability':'Start Your Journey'}

            <ArrowRight
              size={20}
              className="motion-safe:group-hover:translate-x-1 transition-transform"
            />
          </a>

        </motion.div>

      </div>

    </section>
  )
}

export default Wellness
