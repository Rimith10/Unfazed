import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import sandbox from '../unfazed-backend/sandbox.js'
import listen from '../unfazed-backend/src/realtime.js'
import assert from 'node:assert/strict'
const { app, close } = await sandbox.start(true, 'http://localhost:5273')
process.env.FRONTEND_URL = 'http://localhost:5273'
process.env.VITE_API_BASE_URL = 'http://localhost:5100/api'
await sandbox.seed()
const server = listen(app, 5100, 'localhost')
const vite = await createServer({
  server: { port: 5273, strictPort: true },
  cacheDir: 'node_modules/.vite-audit',
})
let browser
try {
  await vite.listen()
  browser = await chromium.launch(
    process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH, headless: true }
      : { channel: 'chrome', headless: true },
  )
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(9000)
  const errors = [],
    issues = []
  page.on('pageerror', (e) => errors.push(e.name))
  await page.route('https://**', (r) => r.abort())
  const open = async (path) => {
    await page.goto('http://localhost:5273/' + path, {
      waitUntil: 'domcontentloaded',
    })
  }
  async function accessibility(target) {
    await target.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
    const violations = await target.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
          },
        })
      ).violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target)]),
    )
    console.log(new URL(target.url()).pathname, JSON.stringify(violations))
    issues.push(...violations)
  }
  const fits = async () => {
    await page.waitForTimeout(400)
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'Overflow ' + new URL(page.url()).pathname,
    )
  }
  const button = (name) =>
    page.getByRole('button', { name, exact: true }).first()
  const field = (name) => page.locator('[name="' + name + '"]')
  for (const width of [1366, 375, 320]) {
    await page.setViewportSize({ width, height: 820 })
    await open('')
    await button('Ask Cosmos').click()
    if (width === 375) {
      await accessibility(page)
      await page.getByLabel('Your message').fill('hello')
      await button('Send message').click()
      await page.getByText(/I can help you explore/).waitFor()
      await button('Clear conversation').click()
    }
    await page.keyboard.press('Escape')
    await page.keyboard.press('Tab')
    await page.locator('#therapists').waitFor()
    if (width === 375) {
      await button('Toggle navigation').click()
      await accessibility(page)
      await page.keyboard.press('Escape')
      assert.equal(
        await button('Toggle navigation').getAttribute('aria-expanded'),
        'false',
      )
      await page.locator('#faq button').first().press('Enter')
      assert.equal(
        await page.locator('#faq button').first().getAttribute('aria-expanded'),
        'true',
      )
      await page.getByLabel('Revenue period').selectOption('Weekly')
      for (const item of await page.locator('footer summary').all()) {
        await item.click()
        await item.click()
      }
    }
    assert.deepEqual(
      await page.evaluate(() =>
        Array.from(document.links)
          .map((a) => a.getAttribute('href'))
          .filter(
            (h) =>
              h.startsWith('#') &&
              h.length > 1 &&
              !document.getElementById(h.slice(1)),
          ),
      ),
      [],
    )
    await fits()
    if (width === 375) await accessibility(page)
    await field('language').focus()
    await page.keyboard.press('Alt+ArrowDown')
    await page.keyboard.press('Escape')
    assert(
      await field('language').evaluate((el) => document.activeElement === el),
    )
    await field('language').selectOption('English')
    assert.equal(await field('language').inputValue(), 'English')
    await button('Search').click()
    await page.getByText('Mira Sen').waitFor()
    await fits()
    assert.equal(
      await page.getByText('View practice', { exact: false }).count(),
      4,
    )
    if (width === 375) await accessibility(page)
    await page.getByText('Reset filters').click()
    await page.getByText('Dev Kumar').waitFor()
    console.log('Directory and Cosmos', width)
  }
  await open('search?language=English&fee=4')
  await page.getByText(/No matching profiles/).waitFor()
  await page.route('**/api/profiles*', (route) => route.abort(), { times: 1 })
  await open('search')
  await button('Retry search').click()
  await page.getByText('Mira Sen').waitFor()
  await open('dashboard')
  await page.getByText('Log in to continue').waitFor()
  const therapist = await browser.newPage({
    viewport: { width: 390, height: 844 },
  })
  therapist.setDefaultTimeout(10000)
  await therapist.route('https://**', (r) => r.abort())
  const tf = (n) => therapist.locator('[name="' + n + '"]')
  const tb = (n) =>
    therapist.getByRole('button', { name: n, exact: true }).first()
  await therapist.goto('http://localhost:5273/register')
  const tpw = crypto.randomUUID()
  await tf('name').fill('Sample Practice')
  await tf('role').selectOption('therapist')
  await tf('email').fill('practice@example.test')
  await tf('password').fill(tpw)
  await tb('Create account').click()
  await tf('otp').fill(
    (await therapist.getByText(/Local demo inbox/).innerText()).match(
      /\d{6}/,
    )[0],
  )
  await tb('Verify email').click()
  await tf('email').fill('practice@example.test')
  await tf('password').fill(tpw)
  await tb('Log in').click()
  await therapist.locator('.workspace-nav a[href="#profile"]').click()
  for (const [k, v] of Object.entries({
    qualification: 'Demo',
    languages: 'English',
    specializations: 'Demo',
    services: 'Consultation',
    fee: '500',
    bio: 'Fictional profile',
  }))
    await tf(k).fill(v)
  await tb('Publish profile').click()
  await therapist.getByText('View /sample-practice').waitFor()
  await therapist.locator('.workspace-nav a[href="#hours"]').click()
  await tb('Save hours & reset individual blocks').click()
  await tb('Block slot').waitFor()
  assert(
    await therapist.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    'Therapist dashboard overflow',
  )
  console.log('Therapist profile and availability passed')
  await accessibility(therapist)
  await open('register')
  await field('name').waitFor()
  await accessibility(page)
  await button('Create account').click()
  assert.equal(await field('name').getAttribute('aria-invalid'), 'true')
  const pw = crypto.randomUUID()
  await field('name').fill('Demo Visitor')
  await field('email').fill('visitor@example.test')
  await field('password').fill(pw)
  await button('Create account').click()
  const inbox = page.getByText(/Local demo inbox/)
  await inbox.waitFor()
  await field('otp').fill((await inbox.innerText()).match(/\d{6}/)[0])
  const code = await field('otp').inputValue()
  await button('Resend after 60 seconds').click()
  await page.getByText(/Please wait 60 seconds/).waitFor()
  await page.reload()
  await field('otp').fill(code)
  await button('Verify email').click()
  await field('email').fill('visitor@example.test')
  await field('password').fill(pw)
  await button('Log in').click()
  await page.getByText(/No upcoming appointments/).waitFor()
  await open('sample-practice')
  await field('city').fill('Demo')
  await field('age').fill('30')
  await field('concern').fill('Example')
  await field('history').fill('Example')
  await field('consent').check()
  await fits()
  await accessibility(page)
  await button('Reserve & continue to payment').click()
  await button('Simulate payment / use credit').click()
  await page.locator('.workspace-nav a[href="#billing"]').click()
  await page.getByText('Download invoice').waitFor()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Download invoice').click(),
  ])
  assert.equal(await download.failure(), null)
  await fits()
  await accessibility(page)
  await therapist.reload()
  await therapist.locator('.workspace-nav a[href="#appointments"]').click()
  await therapist.getByText('Session notes & history').first().click()
  await therapist.getByText('Write note').first().click()
  await tf('body').last().fill('Private example only')
  await tb('Save note').click()
  await therapist.getByText('Session notes & history').first().click()
  await therapist.getByText('Private example only').first().waitFor()
  await therapist.locator('.workspace-nav a[href="#messages"]').click()
  await page.locator('.workspace-nav a[href="#messages"]').click()
  await page.getByText('Practice chat').waitFor()
  await field('body').fill('Hello practice')
  await button('Send').click()
  await therapist.getByText(/Hello practice/).waitFor()
  await page.getByText('✓ Read').first().waitFor()
  await tf('body').first().fill('Welcome visitor')
  await tb('Send').click()
  await page.getByText(/Welcome visitor/).waitFor()
  await page.reload()
  await page.locator('.workspace-nav a[href="#billing"]').click()
  await page.getByText('Download invoice').waitFor()
  await page.locator('.workspace-nav a[href="#appointments"]').click()
  await page.getByText('Session notes').first().click()
  assert.equal(await page.getByText('Private example only').count(), 0)
  console.log('Two-browser chat and private note exclusion passed')
  await therapist.locator('.workspace-nav a[href="#clients"]').click()
  await therapist.getByRole('link', { name: 'Demo Visitor' }).click()
  await therapist.getByText('Client record').waitFor()
  await therapist.getByRole('link', { name: 'Invoice', exact: true }).waitFor()
  await therapist.getByText('All clients').click()
  await therapist.locator('.workspace-nav a[href="#overview"]').click()
  await therapist.getByText('Compare plans').click()
  await tf('plan').selectOption('Practice')
  await accessibility(therapist)
  await tb('Switch demo plan').click()
  await therapist.getByText(/Monthly revenue/).waitFor()
  await accessibility(therapist)
  await button('Log out').click()
  await page.waitForURL('http://localhost:5273/')
  assert.deepEqual(errors, [])
  assert.deepEqual(issues, [])
  console.log(
    'Mobile registration, verification, booking, billing and logout passed',
  )
} finally {
  await browser?.close()
  await vite.close()
  server.closeAllConnections()
  server.close()
  await close()
}
