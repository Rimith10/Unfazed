import picture from '../assets/optimized/how-it-works.webp'
import { motion, useReducedMotion } from 'motion/react'

function HowItWorks() {
  const reduceMotion = useReducedMotion()

  const steps = [
    {
      title: 'Find your therapist',
      description: 'Explore therapists based on your needs, language and budget.'
    },
    {
      title: 'Choose a time',
      description: 'Book a convenient session that fits your schedule.'
    },
    {
      title: 'Meet for your session',
      description: 'Connect with your therapist in a comfortable space.'
    }
  ]

  return (
    <section
      id="how-it-works"
      className="max-w-7xl mx-auto px-6 py-20 scroll-mt-24"
    >
      <div className="grid lg:grid-cols-2 gap-16 items-center">

        {/* Illustration */}
        <motion.img
          src={picture}
          alt="Therapist listening to a client"
          loading="lazy"
          initial={reduceMotion ? false : { opacity: 0, x: -30 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="w-full aspect-square object-cover object-right rounded-3xl"
        />

        {/* Content */}
        <div>
          <h2 className="text-4xl md:text-6xl font-semibold text-forest mb-12">
            How it works
          </h2>

          {steps.map((step, index) => (
            <motion.div
              key={step.title}
              initial={reduceMotion ? false : { opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: index * 0.15 }}
              className="flex gap-6 relative pb-10"
            >

              {index !== steps.length - 1 && (
                <div className="absolute left-6 top-12 bottom-0 w-px bg-peach" />
              )}

              <div className="w-12 h-12 shrink-0 rounded-full bg-peach flex items-center justify-center text-xl font-semibold text-forest">
                {index + 1}
              </div>

              <div>
                <h3 className="font-body text-xl font-bold text-forest mb-2">
                  {step.title}
                </h3>

                <p className="text-gray-600 leading-relaxed">
                  {step.description}
                </p>
              </div>

            </motion.div>
          ))}
        </div>

      </div>
    </section>
  )
}

export default HowItWorks
