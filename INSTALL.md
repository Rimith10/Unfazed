# Install and run Unfazed on Windows

Use Node.js 24 with npm, PowerShell and an up-to-date desktop Chrome for browser checks. Open the folder containing both sibling projects. The audited local branch is **final-audit**. No repository updates, Atlas account or mail setup are needed for the demo.

## Beta and academic review modes

Use [BETA.md](BETA.md) for the private beta with durable feedback and role switching. Once dependencies are installed, build the frontend and use **npm.cmd run beta --prefix unfazed-backend** at http://127.0.0.1:5280. The instructions below use the separate academic review mode to demonstrate registration and verification with fictional inboxes.

## First run

From the project root, use these commands on a fresh checkout. The current workspace already has dependencies installed.

    node --version
    npm.cmd --version
    npm.cmd ci --prefix unfazed-backend
    npm.cmd ci --prefix unfazed-frontend
    npm.cmd run build --prefix unfazed-frontend
    npm.cmd run review --prefix unfazed-backend

Wait for the local demo ready message. Open [the website](http://127.0.0.1:5274) and [database health](http://127.0.0.1:5274/api/health). Expected database status is Connected. Use this exact address for the bundled demo. Keep VITE_API_BASE_URL unset or /api when building for this mode. Never put secrets in a frontend variable.

The review script builds no assets itself. Repeat the build after UI changes and restart after backend changes. Ctrl+C stops the server. Temporary MongoDB data is discarded. The first run can take time to download MongoDB 8.0.12. A cached Windows executable is supported. Allow enough free disk space for the archive and extracted files. If the port is taken, check whether the site is already running before starting another instance.

## Development alternatives

The README covers the two-terminal Vite workflow. Use one backend at a time on port 5000. Use the following when the MongoDB download is unavailable, with each command in its own terminal.

    npm.cmd run demo --prefix unfazed-backend
    npm.cmd run dev --prefix unfazed-frontend

Visit http://localhost:5173. This fallback uses Mingo instead of MongoDB and intentionally returns a disconnected Mongo health check. Use the seed script in place of demo for a real disposable MongoDB. Both use fabricated data and an in-page code. For accounts with separate roles, use separate browser profiles. Check that your frontend environment points to the intended local API before registering.

## External integrations, separate from demo

The regular backend start and dev commands read the preserved backend environment. They can create indexes, initialize plans, send actual email and write records. Do not use them for the offline walkthrough. Never overwrite existing environment files. On a new isolated installation only, use the two .env.example files as references. Supply values privately through the environment.

| Setting | Purpose |
| --- | --- |
| PORT, NODE_ENV, FRONTEND_URL | API port, environment and exact allowed frontend origin including port, without trailing slash |
| MONGO_URI | Dedicated test cluster. Regular mode selects database unfazed. Never use a live cluster for testing. |
| JWT_SECRET, OTP_SECRET, JWT_EXPIRES_IN | Separate random signing secrets and session lifetime |
| EMAIL_USER, EMAIL_PASS | Approved Gmail test mailbox and app password for Nodemailer |
| RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET | Test account only. Server requires the rzp_test_ prefix. |
| RAZORPAY_WEBHOOK_SECRET | Separate signing secret for payment.captured at /api/webhook |
| SERVE_UI, TRUST_PROXY_HOPS | Serve dist in one process and specify the trusted reverse proxy count. Enable the one-hop option only behind exactly one trusted proxy. |
| VITE_API_BASE_URL | Public API address only. Local Vite defaults to http://localhost:5000/api. Same-origin builds default to /api. |

The Render Blueprint is for the restricted beta API. Vercel serves its frontend and proxies /api. See [BETA.md](BETA.md) for the dedicated Atlas databases and approved deployment steps. The provider settings above apply only to the separate regular server. A provider checkout still needs approved test credentials, test capture enabled and an HTTPS webhook endpoint. Use HTTPS, secure cookies, the same site for API and UI, and WebSocket support in any future hosted setup. No publication is required for these local checks.

## Optional Razorpay test account

Only for a separately approved, isolated provider test environment. The two bundled local servers simulate checkout. The hosted beta explicitly blocks provider callbacks. Leave existing local credentials untouched.

1. In the [Razorpay Dashboard](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys/) select Test Mode and generate a test key pair under Account & Settings → API Keys. Supply the test ID and secret to the regular test backend only using the server settings above.
2. Configure automatic capture in test mode. Under [Webhooks](https://razorpay.com/docs/webhooks/setup-edit-payments/) add the approved HTTPS API origin followed by /api/webhook. Subscribe to payment.captured and set a separate random secret matching RAZORPAY_WEBHOOK_SECRET. Local loopback is insufficient for provider delivery.
3. Use only Razorpay test instruments in the hosted checkout. Confirm that a capture updates the dashboard once, a failed attempt leaves the reservation unpaid and a late capture goes to review. No refund automation is provided. Never use a live key or expose a private review server.
