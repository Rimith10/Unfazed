import { useState } from 'react'
import { Plus, Minus } from 'lucide-react'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'

function FAQ({role}) {
  const [activeIndex, setActiveIndex] = useState(null)
  const reduceMotion = useReducedMotion()

  const questions = [
    {
      question: 'How do I find the right therapist?',
      answer: 'Use our search filters to explore therapists based on language, availability and session fees.'
    },
    {
      question: 'How much does a therapy session cost?',
      answer: 'Session fees vary depending on the therapist. You can review their pricing before booking.'
    },
    {
      question: 'Can I reschedule my appointment?',
      answer: 'Open Appointments and select Reschedule or cancel before your session starts. Moving keeps your payment. Cancelling a paid test session returns one practice credit.'
    },
    {
      question: 'How can I join Unfazed as a therapist?',
      answer: 'Select Get Started, choose Therapist and verify your email to create a professional profile and manage your practice.'
    },
    {
      question: 'Can I speak to someone in my preferred language?',
      answer: 'You can explore therapists according to the languages listed on their profiles.'
    },
    {
      question: 'How do video sessions work?',
      answer: 'Once a booking is confirmed, the therapist shares a Google Meet or Zoom link in Appointments. Both participants can use Join session without exchanging phone numbers.'
    },
    {
      question: 'What can the AI assistant help me with?',
      answer: 'Cosmos is a scripted demo that helps with platform navigation, booking queries and support requests. It will not provide diagnosis or treatment.'
    }
  ]

  return (
    <section
      id="faq"
      className="bg-ivory px-6 py-24 scroll-mt-24"
    >

      <div className="max-w-3xl mx-auto">

        <h2 className="text-4xl md:text-5xl font-semibold text-forest text-center">
          Frequently asked questions
        </h2>

        <p className="text-center mt-5 mb-12 text-gray-600">
          A little more clarity before you begin.
        </p>

        <div className="space-y-4">

          {questions.filter((_,i)=>role==='therapist' ? ![0,3,4].includes(i) : role!=='client'||i!==3).map((item, index) => (
            <div
              key={item.question}
              className="border border-[#DDE4D9] rounded-2xl overflow-hidden bg-white/50 hover:border-primary transition-colors"
            >

              <button
                aria-expanded={activeIndex === index}
                onClick={() =>
                  setActiveIndex(
                    activeIndex === index ? null : index
                  )
                }
                className="w-full flex justify-between items-center gap-5 p-6 text-left font-semibold text-forest"
              >

                {item.question}

                {activeIndex === index ? (
                  <Minus size={22} className="shrink-0" />
                ) : (
                  <Plus size={22} className="shrink-0" />
                )}

              </button>

              <AnimatePresence initial={false}>

                {activeIndex === index && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.3
                    }}
                    className="overflow-hidden"
                  >

                    <p className="px-6 pb-6 text-gray-600 leading-relaxed">
                      {item.answer}
                    </p>

                  </motion.div>
                )}

              </AnimatePresence>

            </div>
          ))}

        </div>

      </div>
    </section>
  )
}

export default FAQ
