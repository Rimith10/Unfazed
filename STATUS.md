# Unfazed · private beta preparation

Branch **final-audit**. [Beta setup and remaining checks](BETA.md) · [Testing](TESTING.md)

- Prepared the invite-only hosted beta, same-origin Vercel API rewrite, direct Render WebSocket tickets, separate Atlas connection guards, local role switching and persistent private feedback. No public services launched.
- Fixed a local feedback durability failure found during a rapid Windows shutdown. Acknowledged submissions now use journaled writes. The owned local store flushes on shutdown. All three test entries survived two immediate restarts.
- Passed beta API and offline deployment configuration tests, ESLint and the mobile split-host HTTPS/WSS browser test with security headers. The browser test built into a temporary directory. Production-only backend dependencies installed and modules loaded in an isolated directory.
- Pending approval and platform access for actual provisioning, deployment, hosted cookie and routing verification, Atlas permissions and physical-device testing. No push or deployment. Existing local environment files and live database untouched.

## Previous local academic audit

The integrated branch is final-audit. See [completion evidence](COMPLETION.md), [installation](INSTALL.md) and [test guide](TESTING.md).

- All seven modules have local workflows. Audit fixes include expiring reservations, automatic PDFs, individual client billing history, input and error handling, menu keyboard control and Cosmos contrast.
- Passed npm test, npm run mongo-test, frontend lint/build/browser and both npm audits. Zero audit findings at test time. Chrome checked 320, 375, 390 and 1366 px plus ten built routes at 360 px. Ten selected axe scans passed after correcting contrast.
- Audited build available through npm run review at http://127.0.0.1:5274 while running. Temporary data only. The earlier development servers use a separate session.
- External checks pending for Gmail, Atlas and the Razorpay test account. WhatsApp is a queue stub. Plan switching and checkout are simulated in the sandbox. No live writes, deployment, push or course submission.
- Next step is owner acceptance testing. Obtain approval before any external actions.
