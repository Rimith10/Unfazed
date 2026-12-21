# Unfazed requirement audit

**Scope** · Local student demo, branch final-audit. The original brief and untracked handoff files remain local. No push, hosting, account creation with a provider, course submission, live database write or external message.

**Evidence** · API means an isolated integration assertion. Chrome means a browser action or rendered state. Review means source inspection. Fixture means synthetic provider input. A review entry does not claim a click or an external transaction. Reproduction steps are in TESTING.md.

## Invitation beta addendum

The academic audit below covers the complete local product. The separate friend beta uses isolated fictional workspaces, a BETA badge, a demo notice and private feedback. It deliberately disables standard account registration, OTP delivery and payment webhooks. The API requires invitations in hosted mode. Feedback is stored separately and can be reviewed from the owner's private terminal. See [BETA.md](BETA.md) for the setup and [TESTING.md](TESTING.md) for test evidence.

Deployment preparation now targets Vercel for the UI, Render for API and WebSockets, and dedicated Atlas databases for fictional practice data and feedback. Cloud services remain unprovisioned by this work. The local SSR-style profile metadata check applies to the bundled Express server. The restricted Vercel beta uses a generic no-index shell to keep invitations and workspace content private.

## Requirements by module

| Requirement | Implementation and verification |
| --- | --- |
| 1. Existing MERN scaffold and startup | Preserved React/Vite, Express, Mongoose and Node watch. Disposable MongoDB and bundled server health passed. Atlas was not contacted. |
| Therapist fields and roles | Existing therapist model holds account roles, profile, unique email and slug. Bcrypt hash excluded from JSON. API verified current user and denied unauthorized access. |
| Signup and delivery | Signup makes one automatic delivery request. Pending HTTP-only cookie survives refresh without browser password storage. API and Chrome passed. Gmail adapter present, delivery simulated locally. |
| Expiry, cooldown and attempts | Keyed hash bound to account, ten-minute expiry, 60-second resend delay, five incorrect attempts and atomic consumption. API covered expiry, replacement, simultaneous verification, replay, duplicate email, delivery failure and recovery. |
| Session protections | JWT, HTTP-only same-site cookies, secure production flag, active/verified role lookup, exact allowed origin, JSON and custom-header checks. Account and IP limiters reviewed. Missing origin and unrelated browser denied in tests. Rate limits are per process. |
| Branded profiles | Editor, public name, bio, qualification, languages, specialties, service cards and fee. Collision and reserved slug assertions. Built HTML included profile-specific Open Graph metadata. Chrome direct URL passed. |
| Search | Optional language, availability and fee filters. API exercised no filters, English alone, combinations, ₹499/500/1,000/2,000/2,100 and empty matches. Browser checked reset, outage and retry. |
| Repeatable seed | Test database guard and unique fictional profiles, clients and sessions. Repeated seed invocation passed. Generated credentials are inaccessible. |
| 2. Availability | Weekly template, daily exceptions, blocked starts, buffers and 30/45/60/90-minute choices. API exercised hours, invalid ranges and block. Exception parser and duration choices reviewed. |
| Calendar and time zones | Six-week selectable date grid with browser-local times, IST recurrence and UTC timestamps. Midnight boundary assertions passed. Browser booking passed. |
| Concurrent booking and confirmation | Versioned practice writes. Two concurrent attempts yielded one reservation and one conflict. Reservation removes the slot immediately. Checkout or redemption confirms it. An unpaid hold expires within 15 minutes or at start. Expiry and rebooking tested. |
| Waitlist stretch | Join when full. Saving available hours or cancelling a booking queues an opening notice. API tested reopening. No background delivery when only time passes. |
| 3. CRM | Searchable sortable table, archive/reactivation, tags, selected client URL, visit and payment histories, invoices and notes. Chrome opened the individual record and API tested updates. |
| Intake and consent | First booking requires fictional adult demographics, concern, history, checkbox and server-recorded consent time/version. Missing consent rejected. Answers and access checked by API. No legal compliance claim. |
| Builder stretch | Practice-specific ordered question list with drag and keyboard buttons. JSON labels drive required free-text answers. API exercised storage. Drag gestures reviewed only. |
| 4. Advance checkout | Server prices a held session. Real Razorpay test order adapter and browser checkout exist. Demo substitutes a clearly marked simulation. Provider checkout remains externally unverified. |
| Payment and webhook | Order, transaction, amount in paise, platform fee, net and status. Raw-body HMAC, amount/currency matching, signed capture, invalid signature rejection and replay handling tested with fixtures. A late capture is flagged for review. |
| Packages | Configurable 3/6/12 sessions, rate, validity and remaining credits. Three-session purchase, redemption and expiry denial tested. Six and twelve use the same configuration path. |
| GST-style PDF | Generated automatically on successful settlement, stored with the payment and omitted from dashboard JSON. PDF bytes, download and cross-account denial tested. GST is a training example only. |
| 5. Session notes | Typed private/shared records. Server filters notes before the client response. API checked both types and denied client writes. Chrome checked private exclusion after reload. |
| Rich text and templates | Bold/italic toolbar with parsed text rendering. SOAP and DAP fields. SOAP blocked and then allowed after plan change. DAP and formatting reviewed. |
| 6. Real-time chat | Authenticated Socket.IO events announce changes. Message content travels via authorized HTTP only. Two-way Chrome messaging, read receipts and relationship denial passed. Typing endpoint tested. Socket handlers emit no note content. |
| Notifications | Persisted queue for confirmation, capture, 24-hour reminder if booked sufficiently early, cancellation, outcomes and completed-session follow-up. Due entries visible on dashboard refresh. WhatsApp intentionally stubbed. Optional outbound event email absent. |
| 7. Entitlements | SubscriptionTierConfig holds limits, prices and flags. One canAccess service controls active client capacity, templates and analytics. API checks included a blocked booking at capacity. Sandbox plan switch and upgrade UI passed. No paid subscription checkout. |
| Analytics | Mongo aggregation for monthly paid revenue, active clients and no-show percentage among completed/no-show visits. Tested totals and 50% no-shows. Chrome opened upgraded dashboard. Homepage chart remains labelled sample data. |
| Deployment and submission | Build, SPA fallback, metadata and Render blueprint prepared. Public deployment remains outstanding by instruction. No GitHub push or submission. |

## Page, navigation and control inventory

| Surface | Controls and checks |
| --- | --- |
| / | Desktop and responsive nav, logo, search, How It Works, therapist preview, Pricing, login/signup, hero and wellness links, FAQ, footer anchors and disclosures, back to top and Cosmos. Chrome validated hash targets, menu Escape, FAQ Enter, chart switching, disclosures, delayed reply and clear. |
| /search and /:slug | Selects, submit, reset, results, retry, profile links, date/time, service, intake, consent, reservation, waitlist and client login return. Chrome covered search, empty results, recovery and reservation. Waitlist API tested. |
| /register, /signup, /verify, /login | Role and credentials, signup alias, verify, resend, resume, login, logout and refresh. Alias reviewed. Invalid field state and resend feedback tested. |
| Therapist /dashboard | Section anchors, editor, availability, blocks, question builder, CRM, records, appointments, outcome, notes, chat, billing and analytics. Dashboard and record navigation tested. Some secondary controls have API or source checks only. |
| Client /dashboard | Updates, practice link, visits, shared notes, package selector, redeem, checkout, invoice and chat. Chrome downloaded the PDF and used chat. API exercised redemption and expiry. |
| /pricing and fallback | Plan display and simulation switch. Unknown practice shows no results. Both checked in Chrome. |

## API and persistence inventory

All routes below use the /api prefix. The welcome route at / is replaced by the homepage in bundled mode.

| Interface | Function and boundary |
| --- | --- |
| GET health, profiles, plans | Database readiness, public profile allowlist and tier catalog |
| POST auth/register, auth/login, auth/send-otp, auth/verify-otp, auth/logout and GET auth/me | Registration, session and pending verification boundaries |
| POST profile, questions, hours, block | Therapist-owned practice writes |
| GET desk and POST client, outcome, notes | Role-scoped dashboard and owner-only record changes |
| POST waitlist, book, checkout | Client-only reservations, intake and payment |
| POST webhook and GET invoice/:id | Signed provider callback and owner/purchaser PDF |
| GET and POST chat, POST read, typing | Practice relationship checks and real-time updates |
| POST plan and GET analytics | Sandbox-only therapist plan change and gated aggregates |

Therapist, EmailOTP, Practice and SubscriptionTierConfig are top-level Mongoose models. Practice embeds availability, client records, sessions, consent answers, notes, payments and package balances, messages and queued events. The folder tree in the assignment is a scaffold. Equivalent features are grouped in shared routes and subdocuments rather than one collection per suggested filename. No lead distribution or S3 attachment service is implemented. These appear in the architecture sketch without a mandatory module workflow. Invoices use local database storage.

## Boundaries for acceptance

- Local MongoDB is real. The Mingo fallback is a substitute. Atlas, Gmail delivery and remote Razorpay test checkout were not exercised. In-page OTP and simulated payment are sandbox-only.
- Simultaneous reservation protection is per practice. Dashboards and availability refresh on navigation or reload. Chat updates in real time. There is no automatic refund, external notification worker, live video, long-term file storage or production billing.
- Embedded documents have finite capacity. Production use would require retention, scaling, incident handling, provider reconciliation and privacy review. Use fictional records only.
- Automated tests cannot establish every UI permutation, assistive technology, provider behavior or physical-device result. No public URL exists.
