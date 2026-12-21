import { Leaf, ArrowUp } from 'lucide-react'

function Footer() {
  const sections = [
    {
      title: 'Platform',
      links: [
        { name: 'Find a Therapist', href: '#search' },
        { name: 'How It Works', href: '#how-it-works' },
        { name: 'For Therapists', href: '#therapists' },
        { name: 'Why Unfazed', href: '#why-unfazed' }
      ]
    },
    {
      title: 'Support',
      links: [
        { name: 'Help Centre', href: '#faq' },
        { name: 'FAQs', href: '#faq' },
        { name: 'Start Your Journey', href: '#wellness' }
      ]
    }
  ]

  return (
    <footer className="bg-forest text-white relative overflow-hidden">

      {/* Decorative background */}

      <Leaf
        size={320}
        aria-hidden="true"
        className="absolute -bottom-24 -left-20 opacity-[0.04] -rotate-45 pointer-events-none"
      />

      <div className="relative max-w-7xl mx-auto px-6 pt-20 pb-24">

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-12">

          {/* Brand */}

          <div className="col-span-2 lg:col-span-1">

            <div className="flex items-center gap-2 mb-5">
              <Leaf size={32} />

              <span className="font-heading text-3xl font-bold">
                Unfazed
              </span>
            </div>

            <p className="text-white/75 leading-relaxed max-w-xs">
              Making mental healthcare more accessible,
              one conversation at a time.
            </p>

          </div>

          {/* Navigation Links */}

          {sections.map((section) => (
            <div key={section.title}>

              <h3 className="font-body uppercase text-sm font-semibold tracking-[0.18em] mb-6 text-sage">
                {section.title}
              </h3>

              <div className="flex flex-col gap-4">

                {section.links.map((link) => (
                  <a
                    key={link.name}
                    href={link.href}
                    className="text-white/75 hover:text-white motion-safe:hover:translate-x-1 transition-all duration-300 text-sm"
                  >
                    {link.name}
                  </a>
                ))}

              </div>

            </div>
          ))}

          {/* Demo information */}

          <div>
            <h3 className="font-body uppercase text-sm font-semibold tracking-[0.18em] mb-6 text-sage">
              Demo information
            </h3>

            <div className="flex flex-col gap-4 text-sm text-white/70">
              <details id="privacy" open={location.hash==='#privacy'}><summary>Privacy Policy</summary>Intake v2. We process relevant details for scheduling and therapy services and share intake with the selected therapist. We remain responsible for protecting this information. Use fictional data only. Your practice sees your intake and messages. Clients see shared notes only.</details>
              <details><summary>Demo terms</summary>This student project does not provide clinical care. All payments are simulated or in test mode.</details>
              <details><summary>Cookies</summary>HTTP-only cookies keep your login and pending email verification connected to this browser. Log out to clear them.</details>
            </div>
          </div>

        </div>

        {/* Bottom Footer */}

        <div className="border-t border-white/20 mt-16 pt-7 flex flex-wrap justify-between items-center gap-5">

          <p className="text-sm text-white/70">
            © {new Date().getFullYear()} Unfazed.
            All rights reserved.
          </p>

          <a
            href="#"
            aria-label="Back to top"
            className="flex items-center gap-2 text-sm hover:text-peach transition-colors"
          >
            Back to top
            <ArrowUp size={18} />
          </a>

        </div>

      </div>
    </footer>
  )
}

export default Footer