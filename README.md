# Unfazed · Serenity

**Web Development Major Project · Rimith S Jain**

[Open Unfazed](https://unfazed-serenity.vercel.app/) · [Release configuration](RELEASE.md) · [Submission source](https://github.com/Rimith10/Unfazed/tree/final-release)

Unfazed is a student project for scheduling and managing fictional therapy appointments. The hosted version uses the **final-release** branch. Use an email you control for verification, fictional practice and client information, and Razorpay test instruments only. No real clinical care, payments or tax invoices are provided.

## Reviewer walkthrough

1. Register as a therapist and verify your email. Complete the fictional practice profile, publish it and set future availability. Add custom intake questions under Availability.
2. In a separate browser profile, register as a client with another email. Find the practice, select a time, complete the intake and consent form and reserve a session.
3. Compare the reservation in the therapist’s Payments tab before and after [Razorpay test checkout](https://razorpay.com/docs/payments/payments/test-card-details/). The payment webhook confirms eligible reservations. Download the itemised test receipt from Billing.
4. Check the therapist’s weekly and monthly net earnings. Compare the client payment with the platform fee and therapist share. Review chat and shared notes in the client window. Private notes should stay visible only to the therapist.
5. Compare plans on the [pricing page](https://unfazed-serenity.vercel.app/pricing). The academic Practice upgrade is simulated at ₹0 and enables advanced analytics and note templates.

## Architecture

React and Vite serve the interface on Vercel. The Express backend runs on Render and uses MongoDB Atlas, Socket.IO, Brevo email verification and signed Razorpay test webhooks. Keep secrets in backend environment variables.

## Local review and earlier milestones

The instructions below describe isolated local review modes. For hosted configuration use [RELEASE.md](RELEASE.md). Earlier milestones are documented in [BETA.md](BETA.md), [TESTING.md](TESTING.md) and [COMPLETION.md](COMPLETION.md).

## Windows quick start

Use Node 24 and npm. From the Unfazed root, install once on a fresh checkout.

    npm.cmd ci --prefix unfazed-backend
    npm.cmd ci --prefix unfazed-frontend

For the audited local build, run the following commands in order.

    npm.cmd run build --prefix unfazed-frontend
    npm.cmd run review --prefix unfazed-backend

Open [the audited demo](http://127.0.0.1:5274). The review server combines the built UI, API and Socket.IO with an isolated MongoDB. Neither external mail nor payment credentials are required. Keep the terminal open. A restart creates a fresh demo.

### Alternative for development

For live editing, open two PowerShell terminals at the root.

    npm.cmd run seed --prefix unfazed-backend

    npm.cmd run dev --prefix unfazed-frontend

Open [Unfazed](http://localhost:5173) and the [health check](http://localhost:5000/api/health). Use localhost consistently. Stop with Ctrl+C. The seed command starts a **temporary MongoDB** named unfazed_test, creates fictional profiles and sessions and runs the API. Restarting discards demo changes. The first run may download MongoDB 8.0.12. The local Windows cache can also supply the extracted executable. For a smaller offline substitute use `npm.cmd run demo --prefix unfazed-backend` instead. That mode uses Mingo to emulate collection operations, so the Mongo health check reports disconnected.

Neither demo loads the backend .env. Both display the fictional OTP in a local demo inbox on the verification screen. Payments are simulated, WhatsApp events are queued and subscription changes are simulated. Use the default Vite API URL. Do not expose a demo server to a network.

## Five-minute local demo

1. Search with just English, then narrow the fee, clear filters and open a profile. Try Cosmos's suggested questions. The landing chart is a sample.
2. Choose Get Started, select Therapist, and use a unique fictional address at example.test. Choose a password of 12 characters or more, up to 72 UTF-8 bytes. Enter the local code and log in. Seeded accounts have random inaccessible passwords.
3. Publish a profile, including a comma-separated language list, fees and services. Save weekly hours. Monday is 1. Overrides take one line per date, for example **2027-01-02 10:00 13:00** or **2027-01-03 closed**. Share the profile link. Optionally add an intake question.
4. Register as a client in a separate private window. Open the link, choose a day and time, provide fictional adult intake details and consent. Reserve, then choose a single test payment or package. Checkout confirms the slot. Download the invoice. Returning clients can skip intake and use matching credits.
5. Refresh the therapist dashboard, open Clients and Practice chat. Exchange messages. Add one private and one shared note under Sessions. Refresh the client view and check that only the shared note appears.
6. Try SOAP on the initial plan. Follow the upgrade prompt and switch the simulated plan. Check revenue and active clients. Only started sessions can be marked completed or no-show. Log out in each window.

## How it works for the viva

| Module | What to explain |
| --- | --- |
| 1 · Foundations | React sends forms to Express. Bcrypt protects passwords. A pending HTTP-only cookie identifies the signup, and a keyed hash protects the OTP. MongoDB checks expiry, attempt count and single use. Login issues a role-checked JWT cookie. Origin and custom-header checks protect writes. Public profiles expose an allowlist. |
| 2 · Scheduling | Luxon generates six weeks of slots in India time. The client renders local dates. MongoDB document version checks let only one conflicting booking save. Overrides, blocks, buffers and waitlist events all use the same slot calculation. |
| 3 · CRM | Each practice stores its own client records. Intake answers, consent version and server time are captured on the first booking. The therapist can search and sort, edit tags and archive clients. |
| 4 · Billing | The server calculates paise amounts. In provider mode only a signed captured-payment webhook settles an order. Replays do not add credits. Settlement generates and stores the invoice PDF. Older paid records without a PDF can still render one on download. |
| 5 · Documentation | The API removes private notes before sending client sessions. Freeform text supports bold and italic with a toolbar and parsed markup. SOAP and DAP use structured fields. No raw note HTML is executed. |
| 6 · Communication | Authenticated Socket.IO events trigger a fresh authorized message fetch. Typing and read receipts are scoped to a practice relationship. Bookings, payments, due reminders and outcomes appear in a simulated notification queue. |
| 7 · Plans | SubscriptionTierConfig stores caps, prices and feature flags. canAccess controls new active clients, templates and analytics. MongoDB groups monthly payments and computes active clients and no-shows. |

The model called Therapist stores both account roles to preserve the existing collection. Practice embeds sessions, client data, payments, notifications and chat so related writes can use a single optimistic save. This suits a small demo. High-volume use would need separate collections, pagination, retention policies, stronger privacy controls and a durable notification worker.

## Checks

The Chrome suite starts its own isolated servers on ports 5100 and 5273 and requires desktop Chrome.

    npm.cmd test --prefix unfazed-backend
    npm.cmd run mongo-test --prefix unfazed-backend
    npm.cmd run lint --prefix unfazed-frontend
    npm.cmd run build --prefix unfazed-frontend
    npm.cmd run browser --prefix unfazed-frontend
    npm.cmd audit --prefix unfazed-backend
    npm.cmd audit --prefix unfazed-frontend

The OTP recovery test deliberately causes a delivery error. Do not run the older testEmail, testOtp or testRegister scripts for offline verification. They may send mail or touch a configured database.

## Legacy development server configuration

Use only a dedicated empty project database and approved test accounts. Preserve existing environment files. See both .env.example files. The regular backend **dev** command retains node --watch and uses the configured database and real mail service. It can write data and send mail.

- Set PORT, NODE_ENV, FRONTEND_URL (exact origin without trailing slash), MONGO_URI, independent random JWT_SECRET and OTP_SECRET, JWT_EXPIRES_IN, EMAIL_USER and EMAIL_PASS (Gmail app password). The regular connection selects the database named unfazed. Configure the mail account before signup.
- Use only Razorpay test credentials in RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET. Configure a separate RAZORPAY_WEBHOOK_SECRET for payment.captured at **/api/webhook** on the public HTTPS API. Set test auto-capture. The server rejects live key prefixes. No secrets belong in Vite.
- The development server proxies /api and Socket.IO to the local backend. Production uses /api on the frontend origin. The Render Blueprint now starts the public beta API only. Vercel serves the frontend. See [BETA.md](BETA.md) before any future hosted setup.
- The plan switch is disabled outside the sandbox. Outside the demo an operator assigns a configured plan. WhatsApp is a stub. An unpaid reservation expires after 15 minutes or at the session start, whichever comes first. A late capture is flagged for review. There are no automated refunds, video calls or subscription billing. Invoice GST is a zero-rate training example. See STATUS.md for verification boundaries.

## Archived beta walkthrough

See [BETA.md](BETA.md) for both local environments and [TESTING.md](TESTING.md) for acceptance checks. Explore as a Client opens discovery. Appointment dates, times and receipts use IST. The dashboard groups appointments by practice and status. Download invoice retrieves the payment receipt. Cosmos AI remains scripted demo help. The academic review server alone offers local self-service deletion for fictional registered accounts.
