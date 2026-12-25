import picture from '../assets/optimized/why-unfazed.webp'
import { motion, useReducedMotion } from 'motion/react'
import { CalendarDays, Lock, Languages, Wallet } from 'lucide-react'

function WhyUnfazed({therapist}) {
  const reduceMotion = useReducedMotion()

  const features = [
    {
      icon: CalendarDays,
      title: 'Flexible scheduling',
      description: 'Find session timings that fit your daily routine.'
    },
    {
      icon: Lock,
      title: 'Private conversations',
      description: 'Manage your sessions and shared notes in one place.'
    },
    {
      icon: Languages,
      title: 'Multilingual support',
      description: therapist ? 'Share the languages you speak with clients.' : 'Find a therapist who speaks your preferred language.'
    },
    {
      icon: Wallet,
      title: 'Simple payments',
      description: 'View session fees upfront and manage your payments.'
    }
  ]

  return (
    <section
      id="why-unfazed"
      className="relative overflow-hidden bg-[#FAF7F0]"
    >

      {/* Background illustration */}
      <img
        src={picture} alt="" loading="lazy"
        className="absolute inset-0 h-full w-full object-cover hidden lg:block object-right"
      />

      <div className="relative max-w-7xl mx-auto px-6 py-24">

        <div className="max-w-lg">

          <motion.h2
            initial={reduceMotion ? false : { opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="text-4xl md:text-6xl font-semibold text-forest"
          >
            Why Unfazed?
          </motion.h2>

          <p className="text-gray-600 text-lg mt-6 mb-10 leading-relaxed">
            Thoughtfully designed to make therapy more
            accessible, flexible and stress-free.
          </p>

          <div className="space-y-8">

            {features.map((feature, index) => {
              const Icon = feature.icon

              return (
                <motion.div
                  key={feature.title}
                  initial={reduceMotion ? false : { opacity: 0, x: -25 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.12 }}
                  className="group flex items-center gap-5"
                >

                  <div className="bg-sage text-forest p-4 rounded-full group-hover:bg-forest group-hover:text-white motion-safe:group-hover:scale-110 transition-all duration-300">
                    <Icon size={25} />
                  </div>

                  <div>
                    <h3 className="font-body text-lg font-bold text-forest">
                      {feature.title}
                    </h3>

                    <p className="text-gray-600 mt-1 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>

                </motion.div>
              )
            })}

          </div>

        </div>

      </div>

      {/* Mobile illustration */}
      <img
        src={picture}
        width="1672" height="941" alt="Paper bird flying above green hills"
        loading="lazy"
        className="lg:hidden w-full object-cover"
      />

    </section>
  )
}

export default WhyUnfazed
