import { Badge } from './Beta'
import { api } from '../api'
import { useState, useEffect } from 'react'
import { Leaf, Menu, X } from 'lucide-react'

function Navbar({ beta = false, ready = true }) {
  const [open, setOpen] = useState(false)

  const [signed, setSigned] = useState(false)
  useEffect(() => {
    if (!ready) return
    api('/auth/me')
      .then(() => setSigned(true))
      .catch(() => setSigned(false))
  }, [ready])
  const links = [
    { name: 'Find a Therapist', href: '#search' },
    { name: 'How It Works', href: '#how-it-works' },
    { name: 'For Therapists', href: '#therapists' },
    { name: 'Pricing', href: '/pricing' },
  ]

  return (
    <header
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false)
          event.currentTarget
            .querySelector('[aria-label="Toggle navigation"]')
            .focus()
        }
      }}
      className="sticky top-0 z-50 bg-ivory/90 backdrop-blur-xl shadow-sm"
    >
      <nav className="max-w-7xl mx-auto flex items-center justify-between px-6 py-5">
        <a href="#" className="group flex items-center gap-2">
          <Leaf
            size={32}
            className="text-primary transition-transform duration-500 group-hover:-rotate-12"
          />
          <span className="font-heading text-3xl font-bold text-forest">
            Unfazed
          </span>
          {beta && <Badge />}
        </a>

        <div className="hidden lg:flex items-center gap-9">
          {links.map((link) => (
            <a
              key={link.name}
              href={link.href}
              className="text-sm font-medium hover:text-primary transition-colors"
            >
              {link.name}
            </a>
          ))}
        </div>

        <div className="hidden lg:flex items-center gap-6">
          {signed ? (
            <a href="/dashboard">Dashboard</a>
          ) : (
            <>
              <button
                onClick={() => location.assign('/login')}
                className="font-medium text-sm"
              >
                Log in
              </button>

              <button
                onClick={() => location.assign('/register')}
                className="bg-forest text-white px-6 py-3 rounded-full hover:bg-primary hover:-translate-y-1 transition-all duration-300"
              >
                Get Started
              </button>
            </>
          )}
        </div>

        <button
          className="lg:hidden"
          onClick={() => setOpen(!open)}
          aria-label="Toggle navigation"
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>
      </nav>

      {open && (
        <div className="lg:hidden flex flex-col gap-5 px-6 pb-6">
          {links.map((link) => (
            <a key={link.name} href={link.href} onClick={() => setOpen(false)}>
              {link.name}
            </a>
          ))}

          {signed ? (
            <a href="/dashboard">Dashboard</a>
          ) : (
            <>
              <a href="/login">Log in</a>
              <button
                onClick={() => location.assign('/register')}
                className="bg-forest text-white py-3 rounded-full"
              >
                Get Started
              </button>
            </>
          )}
        </div>
      )}
    </header>
  )
}

export default Navbar
