# Unfazed · final academic release

**Not a clinical service.** Accounts use genuine email verification; practice profiles, intake and payment instruments must be fictional. Razorpay test mode only. The earlier public beta is separate and must not be used as this deployment's data source. Do not copy credentials into Git, screenshots, or frontend variables.

## Final hosting configuration

- Frontend project: `unfazed`; canonical origin `https://unfazed-serenity.vercel.app`.
- Render service: `unfazed-serenity-api` (confirm its URL matches the static Vercel configuration before deploying).
- Release branch: `final-release`, not the existing beta's `final-audit` branch.
- Vercel root: `unfazed-frontend`; Vite; use the checked-in static `vercel.ts`, not an older build-command override. Its API proxy, WebSocket origin and CSP all point at the same API.
- Render root: `unfazed-backend`; Node 24; build `npm ci --omit=dev`; start `node release.js`; health `/api/health`. Do not use `npm run hosted` (that is the beta).
- Atlas: new user with `readWrite` restricted to `unfazed_release` only. Allow only the Render service's documented outbound addresses. Use its SRV connection string with the `unfazed_release` database in the URI. Never copy beta database credentials.

## Render environment (server-only)

| Variable | Value / purpose |
| --- | --- |
| NODE_VERSION | 24 |
| NODE_ENV | production |
| FRONTEND_URL | https://unfazed-serenity.vercel.app |
| RELEASE_DATA_URI | Dedicated Atlas URI, path `/unfazed_release` |
| JWT_SECRET | Independent random secret of at least 32 characters |
| OTP_SECRET | Different independent random secret of at least 32 characters |
| BREVO_API_KEY | Brevo transactional HTTPS API key; enter privately |
| BREVO_SENDER_EMAIL | Verified sender address on that Brevo account |
| RAZORPAY_KEY_ID | Optional test-mode key ID (starts `rzp_test_`) |
| RAZORPAY_KEY_SECRET | Test-mode key secret, required if payment enabled |
| RAZORPAY_WEBHOOK_SECRET | Separate signing secret, required if payment enabled |

Create the Razorpay **test** webhook at the Render API origin + `/api/webhook` for `payment.captured`; never use a live key. Payment is unavailable until this test integration is configured. Free Render cannot send Gmail SMTP traffic; the release uses transactional HTTPS. Existing local SMTP and both demo modes remain available on their original configurations.

## Release verification before sharing

1. Backend `/api/health` returns Connected; frontend `/api/mode` returns `beta:false`, `simulation:false`, `academicRelease:true`.
2. Register fictional therapist and client accounts with actual email addresses used only for verification. Verify a received OTP and log in with each; try bad/expired OTP and bad password. Do not share the code or passwords.
3. Publish a clearly fictional therapist profile and availability, book a future slot as the client, verify the consent and validations, test a Razorpay test instrument, and download the test invoice. Verify chat/notes across separate browser profiles and authorization across accounts.
4. Verify logout and refresh, mobile layout, security headers, appointment calendar, and persistence. The existing isolated sandbox account-deletion feature is **not enabled for public account data**; account retention/deletion needs a separately reviewed policy and implementation before use outside academic demonstration. Do not use real clinical details; no actual therapist verification or emergency care is provided.
5. After the final URL works, retire the beta link without deleting feedback needed for the project.

Local release guards and email API request shape: `node --test unfazed-backend/release.test.js`. No external account, endpoint or credential is contacted by this test.
