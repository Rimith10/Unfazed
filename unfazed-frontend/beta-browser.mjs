import { chromium } from 'playwright-core'
import { build, preview } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import beta from '../unfazed-backend/beta.js'
const temp = fs.mkdtempDisposableSync(
  path.join(os.tmpdir(), 'unfazed-browser-'),
)
const origin = 'https://127.0.0.1:5481',
  upstream = 'https://127.0.0.1:5482'
let browser, backend, ui
try {
  const gitSSL = 'C:/Program Files/Git/usr/bin/openssl.exe'
  execFileSync(
    fs.existsSync(gitSSL) ? gitSSL : 'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      'key.pem',
      '-out',
      'cert.pem',
      '-subj',
      '/CN=127.0.0.1',
      '-days',
      '1',
    ],
    { cwd: temp.path, stdio: 'ignore' },
  )
  const tls = {
    key: fs.readFileSync(path.join(temp.path, 'key.pem')),
    cert: fs.readFileSync(path.join(temp.path, 'cert.pem')),
  }
  const outDir = path.join(temp.path, 'dist')
  // Check the real Vercel configuration with a synthetic hostname. Route the
  // browser exclusively to loopback and apply the production security headers.
  const placeholder = 'https://beta-fixture.onrender.com'
  process.env.VITE_SOCKET_ORIGIN = placeholder
  const { config } = await import('./vercel.ts')
  assert.equal(config.rewrites[0].destination, placeholder + '/api/:path*')
  assert.equal(config.rewrites[1].destination, '/index.html')
  const headers = Object.fromEntries(
    config.headers[0].headers.map(({ key, value }) => [
      key,
      value.replace('wss://beta-fixture.onrender.com', 'wss://127.0.0.1:5482'),
    ]),
  )
  process.env.VITE_SOCKET_ORIGIN = upstream
  await build({ build: { outDir, emptyOutDir: false }, logLevel: 'error' })
  backend = await beta.launch({
    origin,
    folder: path.join(temp.path, 'db'),
    port: 5482,
    tls,
  })
  ui = await preview({
    build: { outDir },
    preview: {
      headers,
      host: '127.0.0.1',
      port: 5481,
      strictPort: true,
      https: tls,
      proxy: { '/api': { target: upstream, secure: false } },
    },
  })
  browser = await chromium.launch(
    process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : { channel: 'chrome' },
  )
  const errors = [],
    issues = []
  async function mobile(width, shared) {
    const page = await browser.newPage({
      viewport: { width, height: 780 },
      isMobile: true,
      hasTouch: true,
      ignoreHTTPSErrors: true,
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(12000)
    page.on('pageerror', (e) => errors.push(e.name))
    await page.route('**/*', (r) =>
      r
        .request()
        .url()
        .startsWith(origin + '/')
        ? r.continue()
        : r.abort(),
    )
    // Emulate two tabs of one visitor with independent role cookies for chat.
    if (shared)
      await page
        .context()
        .addCookies(
          (await shared.context().cookies()).filter(
            (c) => c.name === 'beta_space',
          ),
        )
    await page.goto(origin)
    assert.equal(await page.locator('[name=code]').count(), 0)
    await button(page, 'Give Feedback').waitFor()
    return page
  }
  function button(page, name) {
    return page.getByRole('button', { name, exact: true }).first()
  }
  async function fit(page) {
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'Overflow on ' + new URL(page.url()).pathname,
    )
    const a = await button(page, 'Give Feedback').boundingBox(),
      b = await button(page, 'Ask Cosmos').boundingBox()
    assert(a.x >= 0 && a.x + a.width <= b.x)
  }
  async function axe(page) {
    await page.evaluate(
      fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8'),
    )
    issues.push(
      ...(await page.evaluate(async () =>
        (
          await window.axe.run(document, {
            runOnly: {
              type: 'tag',
              values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
            },
          })
        ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      )),
    )
  }
  const p = await mobile(320)
  await fit(p)
  await button(p, 'Give Feedback').click()
  await p.getByRole('dialog').waitFor()
  await axe(p)
  await p.locator('[name=rating][value="4"]').check()
  await p.locator('[name=category]').selectOption('Design feedback')
  await p.locator('[name=description]').fill('Sample display feedback')
  await button(p, 'Send feedback').click()
  await button(p, 'Done').click()
  assert.equal(await backend.app.locals.feedback.countDocuments(), 1)
  await button(p, 'Ask Cosmos').click()
  await button(p, 'Close assistant').click()
  await button(p, 'Toggle navigation').click()
  await p.keyboard.press('Escape')
  for (const page of [
    'register',
    'signup',
    'verify',
    'login',
    'pricing',
    'search',
    'missing',
  ]) {
    await p.goto(origin + '/' + page)
    await button(p, 'Give Feedback').waitFor()
    await p.waitForTimeout(240)
    await fit(p)
    assert.equal(await p.locator('[name=otp],[name=password]').count(), 0)
  }
  console.log(
    'Mobile feedback, anonymous entry, navigation and protected demo screens passed',
  )
  const therapist = await mobile(390, p)
  await button(therapist, 'Explore as a Therapist').click()
  await therapist.getByRole('heading', { name: 'Your practice' }).waitFor()
  await fit(therapist)
  await therapist.locator('.workspace-nav a[href="#messages"]').click()
  await therapist.getByText('Practice chat').waitFor()
  await button(p, 'Explore as a Client').click()
  await p.getByRole('heading', { name: 'Find your therapist' }).waitFor()
  await fit(p)
  await p.getByText('Dr. Mira Sen', { exact: true }).waitFor()
  assert.equal(await p.getByText('View practice', { exact: false }).count(), 4)
  await p.getByText('View practice', { exact: false }).first().click()
  await p.locator('.month-calendar').waitFor()
  assert((await p.locator('.month-grid button[disabled]').count()) > 0)
  assert(
    (await p.locator('.slot-grid button[aria-pressed=true]').count()) === 1,
  )
  await fit(p)
  await button(p, 'Reserve & continue to payment').click()
  await button(p, 'Preview a declined payment').click()
  await p.getByText(/Simulated decline/).waitFor()
  await button(p, 'Simulate payment / use credit').click()
  await p.locator('.workspace-nav a[href="#billing"]').click()
  await p.getByText('Download invoice').waitFor()
  await p.reload()
  await p.getByText('Download invoice').waitFor()
  await fit(p)
  await p.locator('.workspace-nav a[href="#messages"]').click()
  await p.getByText('Practice chat').waitFor()
  await p.locator('[name=body]').fill('Mobile beta greeting')
  await button(p, 'Send').click()
  await therapist.getByText(/Mobile beta greeting/).waitFor()
  await therapist.locator('[name=body]').first().fill('Mobile reply')
  await button(therapist, 'Send').click()
  await p.getByText(/Mobile reply/).waitFor()
  await button(p, 'Exit demo').click()
  await p.waitForURL(origin + '/')
  await button(p, 'Explore as a Client').waitFor()
  await p.goto(origin + '/dashboard')
  await p.getByText('Log in to continue').waitFor()
  assert.deepEqual(errors, [])
  assert.deepEqual(issues, [])
  console.log(
    'Split HTTPS, secure cookies, booking, simulation, WSS and exit passed',
  )
} finally {
  await browser?.close()
  await ui?.close()
  await backend?.stop()
  temp.remove()
}
