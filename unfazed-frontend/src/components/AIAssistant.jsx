import picture from '../assets/optimized/aura.webp'
import { useState, useEffect, useRef } from 'react'
import {
  X,
  Send,
  Trash2,
  Sparkles,
  ChevronDown
} from 'lucide-react'

import {
  motion,
  AnimatePresence,
  useReducedMotion
} from 'motion/react'

import {Feedback} from './Beta'
const welcomeMessage = {
  sender: 'bot',
  text: 'Hey there! 👋 I’m Cosmos, your Unfazed virtual assistant. How can I help you today?'
}

const suggestions = [
  'Find a therapist',
  'Session pricing',
  'Book an appointment',
  'Join as a therapist'
]

function AIAssistant({feedback,role}) {

  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)

  const [messages, setMessages] = useState([
    welcomeMessage
  ])

  const chatRef = useRef(null)
  const timerRef = useRef(null)
  const inputRef = useRef(null)

  const reduceMotion = useReducedMotion()

  // Automatically scroll to the latest message

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTo({
        top: chatRef.current.scrollHeight,
        behavior: reduceMotion ? 'auto' : 'smooth'
      })
    }
  }, [messages, thinking, open, reduceMotion])

  // Clear pending timers

  useEffect(() => {
    return () => clearTimeout(timerRef.current)
  }, [])

  // Close assistant with Escape key

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    window.addEventListener('keydown', handleEscape)

    return () => {
      window.removeEventListener('keydown', handleEscape)
    }
  }, [])

  // Predefined assistant responses

  function getReply(message) {
    if (role==='therapist' && /book|session|therapist|client/i.test(message))
      return 'Open Appointments to share a video link or update a session. Your Reviews tab shows completed-session feedback.'

    const text = message.toLowerCase().trim()

    if (
      text === 'hi' ||
      text === 'hey' ||
      text.includes('hello') ||
      text === 'hii'
    ) {
      return 'Hey! 😊 Welcome to Unfazed. I can help you explore therapists, session fees, appointments and platform features.'
    }

    if (
      text.includes('your name') ||
      text.includes('who are you')
    ) {
      return 'I’m Cosmos! 🌿 Your virtual support assistant at Unfazed. I’m currently a demo assistant designed to help you navigate the platform.'
    }

    if (
      text.includes('join') ||
      text.includes('register') ||
      text.includes('become a therapist')
    ) {
      return 'We would love to have you on Unfazed! You can explore the For Therapists section to discover our practice management tools. Choose Get Started and select Therapist.'
    }

    if (
      text.includes('price') ||
      text.includes('pricing') ||
      text.includes('cost') ||
      text.includes('fee') ||
      text.includes('budget')
    ) {
      return 'Session fees vary depending on the therapist. Our search interface lets you select a preferred budget, from under ₹500 to above ₹2,000.'
    }

    if (
      text.includes('cancel') ||
      text.includes('reschedule')
    ) {
      return 'Open Appointments and choose Reschedule or cancel before the start. Moving keeps your payment. A cancelled paid test session returns one practice credit.'
    }

    if (
      text.includes('book') ||
      text.includes('appointment') ||
      text.includes('schedule')
    ) {
      return 'Choose a therapist, reserve an available time and complete test checkout to confirm. Sign in with a client account to book.'
    }

    if (
      text.includes('language') ||
      text.includes('kannada') ||
      text.includes('hindi') ||
      text.includes('english')
    ) {
      return 'Our language filter includes English, Hindi, Kannada, Tamil and Telugu. You will be able to find therapists who speak your preferred language.'
    }

    if (
      text.includes('therapist') ||
      text.includes('counsellor') ||
      text.includes('psychologist')
    ) {
      return 'You can explore our Find a Therapist section and choose your preferred language, session fee and availability.'
    }

    if (
      text.includes('payment') ||
      text.includes('refund') ||
      text.includes('upi')
    ) {
      return 'Checkout uses test payments only. Please do not share bank details, card numbers, OTPs or UPI PINs in this chat.'
    }

    if (
      text.includes('privacy') ||
      text.includes('private') ||
      text.includes('secure')
    ) {
      return 'Your privacy matters. This is a demonstration version of Unfazed. Please avoid sharing personal, medical or confidential information here.'
    }

    if (
      text.includes('contact') ||
      text.includes('support') ||
      text.includes('complaint') ||
      text.includes('query')
    ) {
      return 'You can explore our Frequently Asked Questions section. For a booking question, open Practice chat from your dashboard.'
    }

    if (
      text.includes('unfazed') ||
      text.includes('about')
    ) {
      return 'Unfazed is a mental healthcare platform being developed to connect clients with therapists and help professionals manage their practice in one place.'
    }

    if (
      text.includes('thank') ||
      text.includes('thanks')
    ) {
      return 'You’re welcome! 💚 Is there anything else I can help you with?'
    }

    if (
      text.includes('bye') ||
      text.includes('good night')
    ) {
      return 'Take care of yourself! 🌿 I’ll be here whenever you need help navigating Unfazed.'
    }

    return 'I’m still a demo assistant, so I may not understand every question yet. You can ask me about therapists, pricing, appointments or platform features. I cannot provide medical advice.'
  }

  // Send messages with a natural delay

  function sendMessage(message) {

    if (!message.trim() || thinking) return

    const userMessage = message.trim()

    setMessages((previous) => [
      ...previous,
      {
        sender: 'user',
        text: userMessage
      }
    ])

    setInput('')
    setThinking(true)

    const delay = 1200 + (userMessage.length % 20) * 60

    timerRef.current = setTimeout(() => {

      setMessages((previous) => [
        ...previous,
        {
          sender: 'bot',
          text: getReply(userMessage)
        }
      ])

      setThinking(false)

    }, delay)
  }

  // Reset conversation

  function clearChat() {
    clearTimeout(timerRef.current)
    setMessages([welcomeMessage])
    setThinking(false)
    setInput('')
    inputRef.current?.focus()
  }

  return (
    <div className="beta-dock">

      <AnimatePresence>

        {open && (

          <motion.div
            initial={reduceMotion ? false : {
              opacity: 0,
              y: 30,
              scale: 0.92
            }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1
            }}
            exit={{
              opacity: 0,
              y: 20,
              scale: 0.95
            }}
            transition={{
              duration: reduceMotion ? 0 : 0.3
            }}
            className="absolute bottom-20 right-0 w-[380px] max-w-[90vw] h-[570px] max-h-[75dvh] flex flex-col overflow-hidden bg-white rounded-[28px] shadow-2xl border border-gray-100"
          >

            {/* Assistant Header */}

            <div className="bg-gradient-to-r from-forest to-primary text-white p-5 flex items-center justify-between shrink-0">

              <div className="flex items-center gap-3">

                <div className="relative">

                  <img
                    src={picture}
                    alt="Cosmos"
                    className="w-14 h-14 rounded-full object-cover bg-sage border-2 border-white/40"
                  />

                  <span className="absolute bottom-0 right-0 w-4 h-4 bg-green-400 border-2 border-forest rounded-full" />

                </div>

                <div>
                  <h3 className="font-body font-bold text-xl flex items-center gap-2">
                    Cosmos AI
                    <Sparkles size={16} />
                  </h3>

                  <p className="text-xs text-white/80 mt-1">
                    Scripted help · Demo
                  </p>
                </div>

              </div>

              <div className="flex items-center gap-2">

                <button
                  onClick={clearChat}
                  aria-label="Clear conversation"
                  title="Clear conversation"
                  className="p-2 rounded-full hover:bg-white/15 transition-colors"
                >
                  <Trash2 size={18} />
                </button>

                <button
                  onClick={() => setOpen(false)}
                  aria-label="Close assistant"
                  className="p-2 rounded-full hover:bg-white/15 transition-colors"
                >
                  <ChevronDown size={23} />
                </button>

              </div>

            </div>

            {/* Chat Messages */}

            <div
              ref={chatRef}
              role="log"
              aria-live="polite"
              className="flex-1 min-h-0 overflow-y-auto bg-ivory p-4 space-y-5"
            >

              <p className="text-center text-xs text-gray-600">
                Today
              </p>

              {messages.map((message, index) => (

                <motion.div
                  key={index}
                  initial={reduceMotion ? false : {
                    opacity: 0,
                    y: 10
                  }}
                  animate={{
                    opacity: 1,
                    y: 0
                  }}
                  transition={{ duration: 0.25 }}
                  className={`flex items-end gap-2 ${
                    message.sender === 'user'
                      ? 'justify-end'
                      : 'justify-start'
                  }`}
                >

                  {message.sender === 'bot' && (

                    <img
                      src={picture}
                      alt=""
                      className="w-9 h-9 rounded-full object-cover bg-sage shrink-0"
                    />

                  )}

                  <div
                    className={`max-w-[80%] px-4 py-3 text-sm leading-relaxed break-words ${
                      message.sender === 'user'
                        ? 'bg-forest text-white rounded-2xl rounded-br-sm'
                        : 'bg-white text-gray-700 rounded-2xl rounded-bl-sm shadow-sm'
                    }`}
                  >

                    {message.text}

                  </div>

                </motion.div>

              ))}

              {/* Thinking Animation */}

              <AnimatePresence>

                {thinking && (

                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-end gap-2"
                  >

                    <img
                      src={picture}
                      alt=""
                      className="w-9 h-9 rounded-full object-cover bg-sage"
                    />

                    <div>

                      <p className="text-xs text-gray-500 mb-1 ml-1">
                        Cosmos is thinking...
                      </p>

                      <div
                        role="status"
                        aria-label="Cosmos is preparing a reply"
                        className="flex items-center gap-1.5 bg-white px-5 py-4 rounded-2xl rounded-bl-sm shadow-sm"
                      >

                        {[0, 1, 2].map((dot) => (

                          <motion.span
                            key={dot}
                            animate={
                              reduceMotion
                                ? {}
                                : {
                                    y: [0, -6, 0],
                                    opacity: [0.4, 1, 0.4]
                                  }
                            }
                            transition={{
                              duration: 0.7,
                              repeat: Infinity,
                              delay: dot * 0.15
                            }}
                            className="w-2 h-2 bg-primary rounded-full"
                          />

                        ))}

                      </div>

                    </div>

                  </motion.div>

                )}

              </AnimatePresence>

            </div>

            {/* Suggested Questions */}

            <div className="flex flex-wrap gap-2 px-4 py-3 bg-white shrink-0">

              {suggestions.filter((_,i)=>role==='therapist'?i===1:!role||i!==3).map((question) => (

                <button
                  key={question}
                  disabled={thinking}
                  onClick={() => sendMessage(question)}
                  className="text-xs border border-primary/25 rounded-full px-3 py-2 text-primary hover:bg-sage transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed"
                >

                  {question}

                </button>

              ))}

            </div>

            {/* Message Input */}

            <form
              onSubmit={(event) => {
                event.preventDefault()
                sendMessage(input)
              }}
              className="flex items-center gap-2 p-3 border-t border-gray-100 shrink-0"
            >

              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(event) => {
                  setInput(event.target.value)
                }}
                placeholder={
                  thinking
                    ? 'Cosmos is thinking...'
                    : 'Ask Cosmos anything...'
                }
                aria-label="Your message"
                maxLength={500}
                className="flex-1 min-w-0 bg-ivory rounded-full px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/40 transition-all"
              />

              <button
                type="submit"
                disabled={!input.trim() || thinking}
                aria-label="Send message"
                className="bg-forest text-white p-3 rounded-full hover:bg-primary transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed"
              >

                <Send size={19} />

              </button>

            </form>

            {/* Disclaimer */}

            <p className="text-[10px] text-gray-500 text-center pb-3 px-3 shrink-0">
              Automated demo · No medical advice
            </p>

          </motion.div>

        )}

      </AnimatePresence>

      {feedback&&!open&&<Feedback/>}
      {/* Floating Assistant Button */}

      <motion.button
        whileHover={
          reduceMotion ? {} : { scale: 1.05 }
        }
        whileTap={
          reduceMotion ? {} : { scale: 0.95 }
        }
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? 'Close Cosmos' : 'Ask Cosmos'}
        className="flex items-center gap-3 bg-peach text-forest font-semibold pl-2 pr-5 py-2 rounded-full shadow-lg hover:shadow-xl transition-shadow border border-white/50"
      >

        {open ? (

          <div className="w-12 h-12 flex items-center justify-center">
            <X size={24} />
          </div>

        ) : (

          <div className="relative">

            <motion.img
              src={picture}
              alt=""
              animate={
                reduceMotion
                  ? {}
                  : {
                      y: [0, -3, 0]
                    }
              }
              transition={{
                duration: 3,
                repeat: Infinity,
                ease: 'easeInOut'
              }}
              className="w-12 h-12 rounded-full object-cover bg-white/50"
            />

            <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full" />

          </div>

        )}

        <span className="text-sm">
          {open ? 'Close' : 'Ask Cosmos'}
        </span>

        {!open && <Sparkles size={16} />}

      </motion.button>

    </div>
  )
}

export default AIAssistant
