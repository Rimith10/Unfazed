# Unfazed private beta

**Local preparation only. No public URL has been created.** The reviewed branch is final-audit. Obtain the owner's approval before pushing, connecting a repository, provisioning services, deploying or sending invitations. The instructions below separate local use from those future actions.

## Pick the testing environment

Use fictional details only. From the repository root run the build once, then start one of the following servers. Stop with Ctrl+C before switching. Both serve the UI, API and chat together.

    npm.cmd run build --prefix unfazed-frontend

| Purpose | Command | Address |
| --- | --- | --- |
| Private registration and account testing | npm.cmd run review --prefix unfazed-backend | http://127.0.0.1:5274/register |
| Local preview of beta roles | npm.cmd run beta --prefix unfazed-backend | http://127.0.0.1:5280 |

Private review uses a disposable MongoDB, mock inbox and payment simulator. Register your own fictional accounts with separate browser profiles, verify each displayed local code and log in at /login. Profile and account settings on /dashboard allow password-confirmed deletion. This disables the identity and removes identifying account fields, intake and conversations. Future appointments and holds are cancelled. Linked session IDs, billing records and inactive account placeholders remain until the temporary database shuts down. Multi-practice cleanup is sequential and intended only for isolated testing. Downloads, screenshots and backups are outside its reach.

Beta never offers registration, OTP delivery or account deletion. Exit demo clears local access. For a fresh local practice use a separate browser profile. Hosted practice data persists for the invitation. Neither mode sends provider payments. See [INSTALL.md](INSTALL.md) for separate provider prerequisites.

## Local beta on Windows

From the Unfazed root, with Node 24 and both projects' dependencies installed, run these PowerShell commands.

    npm.cmd run build --prefix unfazed-frontend
    npm.cmd run beta --prefix unfazed-backend

Open [the local beta](http://127.0.0.1:5280). It binds to loopback only. Use this exact address. Ctrl+C stops the server. The build command refreshes the local dist folder. If a different bundled demo is running, finish that session first. No Atlas, Gmail, payment or deployment credentials are needed. See [INSTALL.md](INSTALL.md) for a fresh checkout.

- **Explore as a Therapist** opens Dr. Mira Sen's practice. **Explore as a Client** opens therapist discovery as the linked fictional client. Choose Dr. Mira Sen for the returning-client journey. The dashboard keeps her sample appointment and practice chat. The other three directory entries support first-visit testing. Only Dr. Sen has a switchable therapist login.
- **Exit demo** clears this browser's workspace and login cookies. Local practice data is temporary. A new browser profile gets a different local workspace. In the hosted beta the same invitation recovers the same Atlas workspace, even in a second browser. Separate browser profiles are needed for simultaneous therapist and client sessions.
- Registration and real OTP delivery are disabled on both beta servers. Test the standard registration flow with the separate local review command in the README. No actual payment is taken. WhatsApp is a queue stub.
- **Give Feedback** opens beside Cosmos. The form accepts an optional nickname, one of three categories, a rating of 1–5 and a description of 5–2,000 characters. URLs lose their query strings and fragments. Profile slugs become /profile. The API limits submissions to six attempts per workspace every 15 minutes. Avoid all personal, medical and financial data. Basic filters cannot catch every sensitive detail.

### Owner-only feedback

Use a private terminal under the same Windows account.

    npm.cmd run feedback --prefix unfazed-backend

This reads local responses, including after a restart. Local feedback uses a separate authenticated MongoDB under **%LOCALAPPDATA%\UnfazedBeta**, outside the repository. Keep the database files and local key private and together. The CLI prints descriptions, so never paste its output into shared logs. There is no browser read or export endpoint. Local feedback is never copied to Atlas automatically.

## Future hosted setup after approval

One Vercel URL serves the interface and forwards /api requests to Render. A server-issued ticket authorizes the direct secure Socket.IO connection to Render. The public frontend assets and invitation screen are visible to anyone with the URL. The data and API require an invitation, except the health, mode and invitation endpoints. This is a student beta with fictional records.

### 1. Prepare isolated MongoDB Atlas access

Use a **new beta Atlas project or cluster**. Keep the existing live cluster, local .env files and existing database users untouched. Never reuse the regular MONGO_URI. Prepare the following databases and credentials with separate users. Use Atlas-generated SRV URIs with URL-encoded credentials, the exact database path and authSource=admin. Allowed optional query keys are authSource, retryWrites, w and appName.

| Server setting | Database | Intended access |
| --- | --- | --- |
| BETA_DATA_URI | unfazed_beta_test | Practice account with readWrite on this database only. Mongoose creates indexes and initializes tier configuration. |
| BETA_FEEDBACK_URI | unfazed_feedback_test | Separate writer. Pre-create the feedback collection and prefer insert-only privileges on it. Keep this account outside the practice database. |
| BETA_REVIEW_URI | unfazed_feedback_test | Owner's local read-only account. Never supply it to Render or Vercel. |

Allow the chosen Render service's outbound addresses in the Atlas access list. Allow only the owner's current address for private review. Do not open the cluster to all IPs. Confirm both database users can authenticate before testing. See [Render outbound addresses](https://render.com/docs/outbound-ip-addresses) and [Atlas access lists](https://www.mongodb.com/docs/atlas/security/ip-access-list/).

### 2. Prepare one invitation per friend

Run once per tester in a private interactive terminal, only when preparing to invite them.

    npm.cmd run invite --prefix unfazed-backend

Keep the private invitation for that friend. Put only the second value, its digest, in the comma-separated Render setting BETA_INVITE_HASHES. Do not put either in the repository, the frontend or a URL. Anyone who has the same invitation can reopen the same fictional practice. Use a different invitation per person. Removing a digest on Render and restarting the service revokes access to that workspace. This does not erase stored records. Maintain a separate retention and deletion schedule for test records and feedback.

### 3. Configure the two hosts

Decide the final stable Vercel production origin and Render service name together. Avoid preview URLs. Do not include a trailing slash or path. After authorization, ensure both hosts use the approved final-audit commit. Host project creation can trigger a first deployment. The Render blueprint disables subsequent automatic deploys. Review Vercel Git deployment settings separately.

**Render** — use the root [render.yaml](render.yaml) Blueprint, or a Node 24 web service rooted at unfazed-backend. Build with **npm ci --omit=dev**, start with **npm run hosted**, and check **/api/health**. Use one instance initially because Socket.IO rooms and rate counters are in memory. The hosted command checks settings before opening a database connection and never loads the project's .env.

| Render variable | Value |
| --- | --- |
| FRONTEND_URL | Exact HTTPS production Vercel origin |
| JWT_SECRET | Independent random secret of at least 32 characters. The Blueprint generates it. Keep stable between releases. |
| BETA_DATA_URI, BETA_FEEDBACK_URI | The two dedicated Atlas URIs above, with different usernames |
| BETA_INVITE_HASHES | One or more invitation digests separated by commas |
| NODE_ENV, TRUST_PROXY_HOPS | production and 1 as configured. Verify proxy behavior and client IP attribution on the real host. |

Render provides PORT. Do not configure Atlas review, Gmail, OTP, Razorpay or regular production database credentials on this service. The hosted beta is deliberately limited to the demo workflows.

**Vercel** — root directory **unfazed-frontend**, Node 24, Vite framework, **npm run build**, output **dist**. Set **VITE_SOCKET_ORIGIN** to the canonical Render HTTPS origin ending in .onrender.com. This is a public hostname. Include no path or trailing slash. The [programmatic Vercel configuration](unfazed-frontend/vercel.ts) uses it to create the API rewrite and allow WSS in the content security policy. No other custom environment variables are required on Vercel. Never put credentials into VITE_ variables. Do not use VITE_API_BASE_URL in a production build. Rebuild the frontend if the Render origin changes.

References for provisioning are [Vercel configuration](https://vercel.com/docs/project-configuration/vercel-ts), [external rewrites](https://vercel.com/docs/routing/rewrites), [Render Blueprints](https://render.com/docs/blueprint-spec) and [Render WebSockets](https://render.com/docs/websocket).

### 4. Private review of hosted feedback

Use a trusted private terminal with the owner-only BETA_REVIEW_URI supplied through a private secret manager for that process. Never type a credential directly into command history or store it in project files.

    npm.cmd run feedback:atlas --prefix unfazed-backend

This command reads only the dedicated feedback collection. Alternatively, use Atlas with the owner read-only account. Treat all free text as untrusted.

### 5. Acceptance before inviting anyone

1. Check the Render health endpoint and the same /api/health path through Vercel. Both should report Connected. Test an actual feedback insert separately because health reports connection state only.
2. Open Vercel in a clean browser. Verify invitation rejection, no ordinary registration or OTP response, denied profile/API access before entry, and successful entry with a private test invitation. Check that secure HTTP-only cookies survive a reload.
3. Use two different invitations to confirm isolation. Use the same test invitation in two separate browser profiles to test both roles, booking, payment simulation, direct WSS chat and a shared note. Check that a private note never appears on the client.
4. Test feedback from a query-bearing page, review with the owner account, restart the hosted service and check persistence. Confirm there is no tester-facing read endpoint. Check a revoked invitation and actual mobile devices.
5. Once the owner accepts the result, share only the Vercel HTTPS address plus each friend's individual invitation privately. Ask testers to use fictional data, exit when finished and report issues via Give Feedback.

**Current limits** · No hosted endpoint, Atlas access, cloud logs or provider routing have been verified. The automated mobile checks use Chrome emulation. Invitation access is reusable and is not an identity-verification service. A real clinical launch would need a separate review of security, consent, retention and operational controls.
