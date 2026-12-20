import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const heading = (page: Page) => page.locator('.decision h2')
const chosen = (page: Page) => page.locator('.aircraft.selected')
const taskCount = (page: Page) => page.locator('.facts div').filter({ hasText: 'Tasks created' }).locator('dd')
const center = (page: Page) => chosen(page).evaluate(marker => {
  const rect = marker.getBoundingClientRect()
  return [rect.x + rect.width / 2, rect.y + rect.height / 2]
})

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: 100000 })
  await page.clock.pauseAt(101000)
})

test('the first decision fits and the illustration agrees with the distance ranking', async ({ page }) => {
  await page.goto('./')
  for (const [width, height] of [[320, 568], [390, 844], [800, 720], [1280, 720]]) {
    await page.setViewportSize({ width, height })
    await expect(button(page, 'Submit request')).toBeInViewport({ ratio: 1 })
    const distances = await page.locator('.aircraft').evaluateAll(aircraft => {
      const pickup = document.querySelector('.clearing')!.getBoundingClientRect()
      return aircraft.map(a => {
        const rect = a.getBoundingClientRect()
        return Math.hypot(rect.x + rect.width / 2 - pickup.x - pickup.width / 2,
          rect.y + rect.height / 2 - pickup.y - pickup.height / 2)
      })
    })
    expect(distances[0]).toBeLessThan(distances[1])
    expect(distances[1]).toBeLessThan(distances[2])
  }
})

test('nested production build: keyboard choice, review and distinct human actions', async ({ page, baseURL }) => {
  const requests: string[] = []
  page.on('request', r => requests.push(r.url()))
  await page.goto('./')
  await expect(page).toHaveTitle('Wheels Up: MEDEVAC Dispatch')
  await expect(heading(page)).toHaveText('Rescue 24')
  await expect(page.getByRole('radio', { name: /Rescue 12/ })).toBeDisabled()
  await page.locator('.request summary').click()
  await expect(page.locator('.request dl > div')).toHaveCount(9)
  await page.locator('.request summary').click()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('radio', { name: 'Hoist', exact: true })).toBeFocused()
  await expect(page.locator('.switch label:has(:focus-visible)')).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('ArrowRight')
  await expect(heading(page)).toHaveText('Rescue 12')
  await expect(chosen(page)).toHaveAttribute('data-aircraft', '12')
  await expect(page.locator('.request dd').nth(3)).toHaveText('None')
  await page.keyboard.press('ArrowLeft')
  await expect(chosen(page)).toHaveAttribute('data-aircraft', '24')
  await button(page, 'Submit request').dblclick()
  await page.clock.runFor(1300)
  await button(page, 'Approve Rescue 24').dblclick()
  await expect(button(page, 'Send simulated task')).toBeVisible()
  await page.locator('.candidate').filter({ hasText: 'Rescue 36' }).click()
  await page.locator('.candidate').filter({ hasText: 'Rescue 24' }).click()
  await expect(button(page, 'Approve Rescue 24')).toBeVisible()
  await expect(page.getByRole('status')).toContainText('superseded')
  expect(requests.every(url => url.startsWith(baseURL!))).toBe(true)
})

test('on the ground until departure, measured from receipt, with a single replayable task', async ({ page }) => {
  await page.goto('./')
  const start = await center(page)
  await button(page, 'Submit request').click()
  await page.clock.runFor(1300)
  await button(page, 'Pause').click()
  await page.clock.runFor(1500)
  await expect(page.locator('.clock')).toContainText('00:13')
  await button(page, 'Step 10 seconds').click()
  await button(page, 'Approve Rescue 24').click()
  await button(page, 'Send simulated task').dblclick()
  for (const label of ['Task created', 'Task received', 'Assignment accepted', 'Assignment accepted', 'Wheels up']) {
    if (label !== 'Task created') await button(page, 'Step 10 seconds').click()
    await expect(heading(page)).toHaveText(label)
    expect(await center(page)).toEqual(start)
  }
  await expect(page.locator('.metric strong')).toHaveText('01:03')
  await button(page, 'Step 10 seconds').click()
  expect((await center(page))[0]).toBeGreaterThan(start[0])
  await button(page, 'Play').click()
  await page.clock.runFor(17500)
  await expect(heading(page)).toHaveText('Handoff complete')
  await expect(taskCount(page)).toHaveText('1')
  await page.locator('.inspector summary').click()
  for (const code of ['ACK', 'WILCO', 'EXECUTING', 'DONE_OK']) {
    await expect(page.locator('.inspector table')).toContainText(code)
  }
  await button(page, 'Replay flight').click()
  await expect(heading(page)).toHaveText('Task created')
  await expect(page.locator('.facts')).toContainText('SIM-001')
  await button(page, 'Reset').click()
  await page.clock.runFor(30000)
  await expect(button(page, 'Submit request')).toBeVisible()
  await expect(page.locator('.timeline-list')).toHaveCount(0)
})

test('unavailable aircraft cannot inherit approval and a fully excluded fleet blocks dispatch', async ({ page }) => {
  await page.goto('./')
  await page.locator('.interruptions summary').click()
  await expect(button(page, 'Make Rescue 24 unavailable')).toBeDisabled()
  await button(page, 'Submit request').click()
  await button(page, 'Approve Rescue 24').click()
  await button(page, 'Make Rescue 24 unavailable').click()
  await expect(chosen(page)).toHaveAttribute('data-aircraft', '36')
  await expect(page.getByRole('status')).toContainText('Approval was for Rescue 24')
  await expect(button(page, 'Send simulated task')).toHaveCount(0)
  await page.locator('.inspector summary').click()
  await expect(page.locator('.approval')).toContainText('Superseded · Rescue 24')
  await button(page, 'Approve Rescue 36').click()
  await button(page, 'Make Rescue 36 unavailable').click()
  await expect(button(page, 'Dispatch blocked')).toBeDisabled()
  await expect(chosen(page)).toHaveCount(0)
  await expect(page.locator('.candidate input:enabled')).toHaveCount(0)
})

for (const minutes of [1, 4]) {
  test(`unconfirmed submission at 320px: reconcile the same ID after ${minutes} min`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('./?scoutTheme=dark')
    await page.locator('.interruptions summary').click()
    await page.getByRole('checkbox').check()
    await button(page, 'Submit request').click()
    await page.clock.runFor(1200)
    await button(page, 'Approve Rescue 24').click()
    await button(page, 'Send simulated task').click()
    await expect(heading(page)).toHaveText('Submission unconfirmed')
    await expect(chosen(page)).toHaveClass(/stale/)
    const last = await chosen(page).getAttribute('style')
    const id = await page.locator('.facts dd').first().innerText()
    for (let i = 0; i < minutes; i++) await button(page, 'Step one minute').click()
    expect(await chosen(page).getAttribute('style')).toBe(last)
    await page.locator('.inspector summary').click()
    await expect(page.locator('main')).not.toContainText(/Tasks created|Wheels up|Task created|Handoff complete|Patients aboard/)
    await expect(page.locator('.metric, .routes')).toHaveCount(0)
    await button(page, 'Reconnect by ID').dblclick()
    await expect(heading(page)).toHaveText(minutes === 1 ? 'Wheels up' : 'Handoff complete')
    await expect(page.locator('.facts')).toContainText(id)
    await expect(taskCount(page)).toHaveText('1')
    await expect(page.locator('.metric strong')).toHaveText('00:52')
    await expect(page.locator('.timeline-list li').filter({ hasText: 'Wheels up' }))
      .toContainText(`Learned at 0${minutes}:12`)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  })
}

test('file URL with networking disabled, reduced motion and a self-contained site image', async ({ page }) => {
  await page.context().setOffline(true)
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  const requests: string[] = []
  const errors: string[] = []
  page.on('request', r => requests.push(r.url()))
  page.on('pageerror', error => errors.push(error.message))
  const url = pathToFileURL('dist/wheels-up-offline.html').href
  await page.goto(url)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await button(page, 'Use light theme').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(await page.locator('.request img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  const start = await center(page)
  await button(page, 'Submit request').click()
  await button(page, 'Approve Rescue 24').click()
  await button(page, 'Send simulated task').click()
  await page.clock.runFor(7200)
  await expect(heading(page)).toHaveText('Wheels up')
  expect(await center(page)).toEqual(start)
  await page.clock.runFor(15000)
  await expect(heading(page)).toHaveText('Handoff complete')
  expect(requests).toEqual([url])
  expect(errors).toEqual([])
})
