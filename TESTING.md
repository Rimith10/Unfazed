# Verification and acceptance guide

Use fictional data only. Work from the repository root after installation. Every automated workflow below isolates database writes and avoids external mail or charges. Avoid the legacy testEmail.js, testOtp.js and testRegister.js utilities because they can use configured services.

## Commands and observed results

| PowerShell command | Result and scope |
| --- | --- |
| npm.cmd test --prefix unfazed-backend | Passed both integration scripts using the Mingo driver substitute |
| npm.cmd run mongo-test --prefix unfazed-backend | Passed both scripts using disposable MongoDB 8.0.12, including concurrent reservations and signed webhook fixtures |
| npm.cmd run lint --prefix unfazed-frontend | Passed ESLint |
| npm.cmd run build --prefix unfazed-frontend | Passed Vite production build |
| npm.cmd run browser --prefix unfazed-frontend | Passed Chrome with temporary MongoDB, two browser sessions and ten axe scans |
| npm.cmd audit --prefix unfazed-backend | Zero reported vulnerabilities at audit time |
| npm.cmd audit --prefix unfazed-frontend | Zero reported vulnerabilities at audit time |
| node unfazed-frontend/review.mjs | Passed ten built routes on a running review server at 360 px |

Run review.mjs only after starting the bundled review build. The browser suite starts separate processes on 5100 and 5273. It blocks external HTTPS resources, including web fonts, for reproducibility. The OTP error message in the recovery test is intentional. Check the final process result. There is no separate pre-existing unit-test command. Schedule and entitlement assertions run in the integration journey.

## Public beta checks

Run these commands with Node 24 from the project root. The split browser test requires desktop Chrome and OpenSSL from Git for Windows or the system path. Ports 5481 and 5482 must be available on loopback.

    npm.cmd run test:beta --prefix unfazed-backend
    npm.cmd run browser:beta --prefix unfazed-frontend

Both passed on disposable databases. The API test covers automatic cookie issuance, refresh continuity, expiry and replacement, cross-role session rejection, MongoDB TTL cleanup, global creation and per-IP limits, cross-workspace denial, four fictional practices, disabled OTP routes, feedback validation, read denial, rate limits and persistence through two immediate restarts. The configuration tests reject incomplete or misdirected Atlas settings without connecting to Atlas.

The browser test imports the Vercel configuration using a synthetic Render hostname, checks its rewrite destinations, applies the security headers with a loopback WSS host and simulates the API proxy locally. It checks 320 and 390 px mobile layouts, registration route restrictions, feedback and Cosmos positioning, a feedback accessibility scan, role selection, booking, simulated checkout, dashboard reload, two-way chat and exit. The chat harness starts two controlled browser contexts with the same test workspace and distinct role sessions. Independent visitors receive unrelated workspaces. It does not contact hosted providers. Follow [BETA.md](BETA.md) for the remaining post-approval checks.

## Hands-on acceptance

1. Open the homepage at desktop and mobile widths. Use Tab, Enter and Escape. Verify the menu, anchors, FAQ, sample chart period, footer disclosures and Cosmos. Send hello, wait for a reply and clear it. Filter by English alone for four seed results. English plus above ₹2,000 should be empty. Reset for five profiles.
2. Register a fictional therapist using a unique example.test address. Try an invalid email, a short password and duplicate submission. Copy the displayed code before refreshing. Verify a wrong code is rejected, then use the correct one. Resend within 60 seconds should be blocked. Login resumes unverified registration. The automated test advances expiry without a ten-minute wait.
3. Publish the practice. Copy its branded URL. Save a schedule, try a reversed time range, make a date closed, then block one slot. Add two intake questions and reorder them. The save-hours action resets individual blocks as labelled.
4. Use another browser profile for a client. Visit the branded URL. Try omitting consent. Supply fictional details and reserve a slot. The slot should disappear on refresh in another window. Leaving it unpaid should release it when its hold expires. Refresh to update the displayed state.
5. Choose three sessions and simulate checkout. Verify two credits remain, download the marked invoice and use one credit on another booking with the same fee. A reservation and a successful payment have different statuses.
6. Refresh the therapist dashboard. Sort and filter clients. Open a record by name, check history and invoice, edit tags and return to all clients. Write one private and one shared note. Only the shared one should appear after the client refreshes. Send messages in both directions and check typing and read indicators.
7. Attempt SOAP on Starter. Follow the upgrade prompt, choose Practice and switch the simulated plan. Try structured notes again and inspect the revenue trend. Only started sessions can receive completed or no-show outcomes. The integration suite uses past sessions to test both.
8. Sign out and revisit the dashboard. Confirm protected records no longer render. Compare permission tests, error scenarios and limitations with COMPLETION.md.

Automated WCAG A/AA rule scans cover selected rendered states. They cannot certify all accessibility requirements. Check keyboard-only operation, screen readers, zoom and real phones separately before public release.

## Additional beta acceptance checks

- On the home page, try keyboard selection, Escape, outside click, focus indication and a mobile touch picker. Browsers supporting customizable select use the themed top-layer menu. Others use the platform picker. Test physical devices and screen readers separately.
- Choose Explore as a Client. Select a practice other than Mira Sen. Submit underage, blank and whitespace input. Confirm red borders, messages and retained values. Choose direct discussion, skip history and city, read Privacy Policy in a new tab and explicitly consent. Returning clients skip intake.
- Use two windows to compete for a slot. Check that only one succeeds. Reopen availability and compare the dashboards after the 20-second refresh. Cancel a hold, verify the time reopens, then rebook. Preview the simulated decline, retry and download the PDF twice. Check appointment, fee, receipt ID and test marking.
- In private review only, try a wrong password, then delete a fictional account with the correct password. Check the other session loses access and upcoming appointments are cancelled. Repeat for both roles. In beta verify deletion is unavailable.
- The backend journey covers same-day IST cutoff, closed days, racing requests, expired holds, late settlement, release authorization, receipt ownership, signed fixture replay, cross-session invalidation and both roles. The decline preview is client-side. Actual provider failures and hosted network behavior require independent verification.
