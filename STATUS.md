# Unfazed · public beta preparation

Branch **final-audit**. [Beta setup and remaining checks](BETA.md) · [Testing](TESTING.md)

- Prepared the anonymous hosted beta, same-origin Vercel API rewrite, direct Render WebSocket tickets, separate Atlas connection guards, local role switching and persistent private feedback. No public services launched.
- Fixed a local feedback durability failure found during a rapid Windows shutdown. Acknowledged submissions now use journaled writes. The owned local store flushes on shutdown. All three test entries survived two immediate restarts.
- Passed beta API and offline deployment configuration tests, ESLint and the mobile split-host HTTPS/WSS browser test with security headers. The browser test built into a temporary directory. Production-only backend dependencies installed and modules loaded in an isolated directory.
- Pending approval and platform access for actual provisioning, deployment, hosted cookie and routing verification, Atlas permissions and physical-device testing. No push or deployment. Existing local environment files and live database untouched.

## Public link access

- Removed the entry screen, code generator and Render code configuration. Anyone with the future homepage link receives a signed 12-hour browser workspace. Role logins expire in one hour. API authorization, simulated payments and academic review remain separate.
- Added per-IP issuance limits, a shared MongoDB creation budget, per-workspace request and write limits and automatic expiration of beta accounts and practices. Feedback stays in its separate persistent store.
- Passed frontend lint, production build and mobile browser:beta, backend test, mongo-test and test:beta. The first test run found a stale anonymous route assertion and a browser exit navigation race in the tests. Both checks passed after correcting the tests. Disposable MongoDB removed expired workspaces and retained three feedback submissions across two restarts.
- Before sharing, verify proxy IP attribution, deployed cookies, Atlas TTL indexes, actual mobile browsers and resource usage. No public URL has been provisioned.

## Beta usability and security follow-up

- Added shared Serenity selection controls, themed checkboxes and Cosmos. Client demo begins with discovery. The dashboard groups appointments, messages, receipts and account controls. Seeded beta sessions are labelled.
- Booking now refreshes every 20 seconds on visible profiles and dashboards. IST availability is checked again for checkout and settlement. Practice version conflicts protect concurrent writes. Late captures enter review. First visits require adult age, concern or direct discussion, and explicit intake-v2 consent. History, city and extra answers are optional.
- Added reservation release, PDF booking details, a simulated decline preview and password-confirmed account removal in the private sandbox. See [BETA.md](BETA.md) for retention and environment boundaries.
- Passed backend test, mongo-test and test:beta, frontend lint, build, browser and browser:beta. Tests included isolated MongoDB, a signed payment fixture, mobile Chrome emulation, selected axe scans, two-browser chat, simulated HTTPS routing and secure WebSockets. The OTP recovery test deliberately produces a delivery error.
- Pending physical phone and screen reader checks, external provider credentials and genuine Razorpay test checkout, Gmail delivery and approved hosting verification. Unsupported browsers retain their platform picker. The public beta uses public link access and simulated payments. Nothing was deployed.

## Previous local academic audit

The integrated branch is final-audit. See [completion evidence](COMPLETION.md), [installation](INSTALL.md) and [test guide](TESTING.md).

- All seven modules have local workflows. Audit fixes include expiring reservations, automatic PDFs, individual client billing history, input and error handling, menu keyboard control and Cosmos contrast.
- Passed npm test, npm run mongo-test, frontend lint/build/browser and both npm audits. Zero audit findings at test time. Chrome checked 320, 375, 390 and 1366 px plus ten built routes at 360 px. Ten selected axe scans passed after correcting contrast.
- Audited build available through npm run review at http://127.0.0.1:5274 while running. Temporary data only. The earlier development servers use a separate session.
- External checks pending for Gmail, Atlas and the Razorpay test account. WhatsApp is a queue stub. Plan switching and checkout are simulated in the sandbox. No live writes, deployment, push or course submission.
- Next step is owner acceptance testing. Obtain approval before any external actions.
