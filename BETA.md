# Unfazed public link beta

**Local preparation only. No public URL has been created.** The reviewed branch is final-audit. Obtain the owner's approval before pushing, connecting a repository, provisioning services, deploying or sharing the URL. The instructions below separate local use from those future actions.

## Pick the testing environment

Use fictional details only. From the repository root run the build once, then start one of the following servers. Stop with Ctrl+C before switching. Both serve the UI, API and chat together.

    npm.cmd run build --prefix unfazed-frontend

| Purpose | Command | Address |
| --- | --- | --- |
| Private registration and account testing | npm.cmd run review --prefix unfazed-backend | http://127.0.0.1:5274/register |
| Local preview of beta roles | npm.cmd run beta --prefix unfazed-backend | http://127.0.0.1:5280 |

Private review uses a disposable MongoDB, mock inbox and payment simulator. Register your own fictional accounts with separate browser profiles, verify each displayed local code and log in at /login. Profile and account settings on /dashboard allow password-confirmed deletion. This disables the identity and removes identifying account fields, intake and conversations. Future appointments and holds are cancelled. Linked session IDs, billing records and inactive account placeholders remain until the temporary database shuts down. Multi-practice cleanup is sequential and intended only for isolated testing. Downloads, screenshots and backups are outside its reach.

Beta never offers registration, OTP delivery or account deletion. Exit demo clears local access. For a fresh local practice use a separate browser profile. A hosted workspace lasts up to 12 hours in the same browser profile. Neither mode sends provider payments. See [INSTALL.md](INSTALL.md) for separate provider prerequisites.

## Local beta on Windows

From the Unfazed root, with Node 24 and both projects' dependencies installed, run these PowerShell commands.

    npm.cmd run build --prefix unfazed-frontend
    npm.cmd run beta --prefix unfazed-backend

Open [the local beta](http://127.0.0.1:5280). It binds to loopback only. Use this exact address. Ctrl+C stops the server. The build command refreshes the local dist folder. If a different bundled demo is running, finish that session first. No Atlas, Gmail, payment or deployment credentials are needed. See [INSTALL.md](INSTALL.md) for a fresh checkout.

- **Explore as a Therapist** opens Dr. Mira Sen's practice. **Explore as a Client** opens therapist discovery as the linked fictional client. Choose Dr. Mira Sen for the returning-client journey. The dashboard keeps her sample appointment and practice chat. The other three directory entries support first-visit testing. Only Dr. Sen has a switchable therapist login.
- **Exit demo** clears this browser's workspace and login cookies. Local practice data is temporary. A new browser profile gets a different local workspace. Switch roles within the same browser profile to see both sides of your practice. Tabs share the active role. A new browser profile or device starts independently. Workspace cookies are private. Never share them.
- Registration and real OTP delivery are disabled on both beta servers. Test the standard registration flow with the separate local review command in the README. No actual payment is taken. WhatsApp is a queue stub.
- **Give Feedback** opens beside Cosmos. The form accepts an optional nickname, one of three categories, a rating of 1–5 and a description of 5–2,000 characters. URLs lose their query strings and fragments. Profile slugs become /profile. The API limits submissions to six attempts per workspace every 15 minutes. Avoid all personal, medical and financial data. Basic filters cannot catch every sensitive detail.

### Owner-only feedback

Use a private terminal under the same Windows account.

    npm.cmd run feedback --prefix unfazed-backend

This reads local responses, including after a restart. Local feedback uses a separate authenticated MongoDB under **%LOCALAPPDATA%\UnfazedBeta**, outside the repository. Keep the database files and local key private and together. The CLI prints descriptions, so never paste its output into shared logs. There is no browser read or export endpoint. Local feedback is never copied to Atlas automatically.

## Future hosted setup after approval

One Vercel URL serves the interface and forwards /api requests to Render. A server-issued ticket authorizes the direct secure Socket.IO connection to Render. Anyone with the URL can load the homepage. The server issues a signed, HTTP-only SameSite=Lax cookie with a random 256-bit identifier and a fixed 12-hour lifetime. Hosted cookies require HTTPS. A separate one-hour demo login authorizes the selected role. Re-select a role if it expires. Refreshing preserves the workspace while its cookie remains valid.

### 1. Prepare isolated MongoDB Atlas access

Use a **new beta Atlas project or cluster**. Keep the existing live cluster, local .env files and existing database users untouched. Never reuse the regular MONGO_URI. Prepare the following databases and credentials with separate users. Use Atlas-generated SRV URIs with URL-encoded credentials, the exact database path and authSource=admin. Allowed optional query keys are authSource, retryWrites, w and appName.

| Server setting | Database | Intended access |
| --- | --- | --- |
| BETA_DATA_URI | unfazed_beta_test | Practice account with readWrite on this database only. Mongoose creates indexes and initializes tier configuration. |
| BETA_FEEDBACK_URI | unfazed_feedback_test | Separate writer. Pre-create the feedback collection and prefer insert-only privileges on it. Keep this account outside the practice database. |
| BETA_REVIEW_URI | unfazed_feedback_test | Owner's local read-only account. Never supply it to Render or Vercel. |

Allow the chosen Render service's outbound addresses in the Atlas access list. Allow only the owner's current address for private review. Do not open the cluster to all IPs. Confirm both database users can authenticate before testing. See [Render outbound addresses](https://render.com/docs/outbound-ip-addresses) and [Atlas access lists](https://www.mongodb.com/docs/atlas/security/ip-access-list/).

### 2. Check capacity and cleanup

The homepage creates no practice records. The first directory or role request provisions five fictional accounts and four practices. The beta service creates MongoDB TTL indexes on betaExpiresAt for both collections and for beta_creation_budgets. Permit index creation in the dedicated practice database. Expired cookies lose access immediately. MongoDB later removes expired records asynchronously. Exit demo forgets browser access without waiting for cleanup. Existing records without an expiry field are outside this policy. Feedback has no workspace expiry and remains available only through the private owner workflow.

- New browser sessions are limited to 20 per observed IP per 15 minutes. The shared database budget allows 100 new workspace initializations per fixed 15-minute window. A full budget leaves existing workspaces available.
- Per workspace, allow 120 API requests per minute, 300 ordinary write attempts per 12 hours, 30 role switches and six feedback attempts per 15 minutes. Feedback, exit, socket tickets and chat presence/read signals are excluded from the ordinary write counter.
- The shared initialization budget survives server restarts. Other rate limits are process-local. Before posting on Instagram, verify proxy IP attribution with two networks, monitor Atlas usage and set hosting alerts. Shared egress addresses may group unrelated visitors. Review persistent feedback retention separately.

### 3. Configure the two hosts

Decide the final stable Vercel production origin and Render service name together. Avoid preview URLs. Do not include a trailing slash or path. After authorization, ensure both hosts use the approved final-audit commit. Host project creation can trigger a first deployment. The Render blueprint disables subsequent automatic deploys. Review Vercel Git deployment settings separately.

**Render** — use the root [render.yaml](render.yaml) Blueprint, or a Node 24 web service rooted at unfazed-backend. Build with **npm ci --omit=dev**, start with **npm run hosted**, and check **/api/health**. Use one instance initially because Socket.IO rooms and rate counters are in memory. The hosted command checks settings before opening a database connection and never loads the project's .env.

| Render variable | Value |
| --- | --- |
| FRONTEND_URL | Exact HTTPS production Vercel origin |
| JWT_SECRET | Independent random secret of at least 32 characters. The Blueprint generates it. Keep stable between releases. |
| BETA_DATA_URI, BETA_FEEDBACK_URI | The two dedicated Atlas URIs above, with different usernames |
| NODE_ENV, TRUST_PROXY_HOPS | production and 1 as configured. Verify proxy behavior and client IP attribution on the real host. |

Render provides PORT. Do not configure Atlas review, Gmail, OTP, Razorpay or regular production database credentials on this service. The hosted beta is deliberately limited to the demo workflows.

**Vercel** — root directory **unfazed-frontend**, Node 24, Vite framework, **npm run build**, output **dist**. Set **VITE_SOCKET_ORIGIN** to the canonical Render HTTPS origin ending in .onrender.com. This is a public hostname. Include no path or trailing slash. The [programmatic Vercel configuration](unfazed-frontend/vercel.ts) uses it to create the API rewrite and allow WSS in the content security policy. No other custom environment variables are required on Vercel. Never put credentials into VITE_ variables. Do not use VITE_API_BASE_URL in a production build. Rebuild the frontend if the Render origin changes.

References for provisioning are [Vercel configuration](https://vercel.com/docs/project-configuration/vercel-ts), [external rewrites](https://vercel.com/docs/routing/rewrites), [Render Blueprints](https://render.com/docs/blueprint-spec) and [Render WebSockets](https://render.com/docs/websocket).

### 4. Private review of hosted feedback

Use a trusted private terminal with the owner-only BETA_REVIEW_URI supplied through a private secret manager for that process. Never type a credential directly into command history or store it in project files.

    npm.cmd run feedback:atlas --prefix unfazed-backend

This command reads only the dedicated feedback collection. Alternatively, use Atlas with the owner read-only account. Treat all free text as untrusted.

### 5. Acceptance before sharing the link

1. Check /api/health through both hosts. Open the homepage in a clean browser and check the notice. Confirm the workspace cookie is secure and survives reload.
2. Explore as a Client, book Dr. Mira Sen, simulate payment and download a receipt. Refresh and switch to the therapist role in that browser to verify the appointment and chat. Check registration, OTP and deletion remain unavailable.
3. Open a second browser profile. Verify different records and denial of the first visitor's URLs. Exit and verify that the dashboard requires a role again.
4. Submit fictional feedback, verify owner access and persistence through a hosted restart, and check expiration on Atlas. Verify actual phones, Instagram's in-app browser and WebSocket reconnection.
5. After approval, share only the Vercel HTTPS homepage. No code or account is required. Ask visitors to use fictional information only.

No public endpoint or actual cloud configuration has been verified. The automated browser suite uses local HTTPS and Chrome mobile emulation.
