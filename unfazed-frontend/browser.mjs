import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import sandbox from '../unfazed-backend/sandbox.js'
import listen from '../unfazed-backend/src/realtime.js'
import assert from 'node:assert/strict'
const { app } = await sandbox.start()
await sandbox.seed()
const server = listen(app, 5000, 'localhost')
const vite = await createServer()
let browser
try {
  await vite.listen()
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(9000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.name))
  await page.route('https://**', (r) => r.abort())
  const open = async (path) => {
    await page.goto('http://localhost:5173/' + path, {
      waitUntil: 'domcontentloaded',
    })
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
  for (const width of [1366, 375]) {
    await page.setViewportSize({ width, height: 820 })
    await open('')
    await button('Ask Aura').click()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Tab')
    await fits()
    await field('language').selectOption('English')
    await button('Search').click()
    await page.getByText('Mira Sen').waitFor()
    await fits()
    assert.equal(
      await page.getByText('View practice', { exact: false }).count(),
      4,
    )
    await page.getByText('Reset filters').click()
    await page.getByText('Dev Kumar').waitFor()
    console.log('Directory and Aura', width)
  }
  const therapist = await browser.newPage({
    viewport: { width: 390, height: 844 },
  })
  therapist.setDefaultTimeout(10000)
  await therapist.route('https://**', (r) => r.abort())
  const tf = (n) => therapist.locator('[name="' + n + '"]')
  const tb = (n) =>
    therapist.getByRole('button', { name: n, exact: true }).first()
  await therapist.goto('http://localhost:5173/register')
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
  await tb('Save hours & reset individual blocks').click()
  await tb('Block slot').waitFor()
  assert(
    await therapist.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    'Therapist dashboard overflow',
  )
  console.log('Therapist profile and availability passed')
  await open('register')
  const pw = crypto.randomUUID()
  await field('name').fill('Demo Visitor')
  await field('email').fill('visitor@example.test')
  await field('password').fill(pw)
  await button('Create account').click()
  const inbox = page.getByText(/Local demo inbox/)
  await inbox.waitFor()
  await field('otp').fill((await inbox.innerText()).match(/\d{6}/)[0])
  const code = await field('otp').inputValue()
  await page.reload()
  await field('otp').fill(code)
  await button('Verify email').click()
  await field('email').fill('visitor@example.test')
  await field('password').fill(pw)
  await button('Log in').click()
  await page.getByText(/No appointments/).waitFor()
  await open('sample-practice')
  await field('city').fill('Demo')
  await field('age').fill('30')
  await field('concern').fill('Example')
  await field('history').fill('Example')
  await field('consent').check()
  await fits()
  await button('Confirm booking').click()
  await button('Simulate payment / use credit').click()
  await page.getByText('Download invoice').waitFor()
  await fits()
  await therapist.reload()
  await therapist.getByText('Write note').click()
  await tf('body').last().fill('Private example only')
  await tb('Save note').click()
  await therapist.getByText('Private example only').first().waitFor()
  await therapist.getByText('Practice chat').click()
  await page.getByText('Practice chat').click()
  await field('body').fill('Hello practice')
  await button('Send').click()
  await therapist.getByText(/Hello practice/).waitFor()
  await page.getByText('✓ Read').first().waitFor()
  await tf('body').first().fill('Welcome visitor')
  await tb('Send').click()
  await page.getByText(/Welcome visitor/).waitFor()
  await page.reload()
  await page.getByText('Download invoice').waitFor()
  assert.equal(await page.getByText('Private example only').count(), 0)
  console.log('Two-browser chat and private note exclusion passed')
  await button('Log out').click()
  await page.waitForURL('http://localhost:5173/')
  assert.deepEqual(errors, [])
  console.log(
    'Mobile registration, verification, booking, billing and logout passed',
  )
} finally {
  await browser?.close()
  await vite.close()
  server.closeAllConnections()
  server.close()
}
