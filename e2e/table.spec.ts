import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const card = (page: Page, point: number) =>
  page.getByRole('button', { name: String(point), exact: true })

async function join(page: Page, name: string) {
  await page.goto('/')
  await page.getByLabel('Your name').fill(name)
  await page.getByRole('button', { name: 'Join table' }).click()
  await expect(page.getByRole('status')).toHaveText('Connected')
}

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([])
}

test('two browser contexts share late joins, revised estimates, average, reset and leave', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage({ baseURL: test.info().project.use.baseURL })
  try {
    await join(page, 'Alex')
    await card(page, 5).click()
    await expect(card(page, 5)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('Waiting for one more vote.')).toBeVisible()

    await join(guest, '鈴木')
    await expect(guest.getByRole('row', { name: 'Alex 5' })).toBeVisible()
    await card(guest, 13).click()
    await expect(page.getByText('9.0', { exact: true })).toBeVisible()
    await card(page, 3).click()
    await expect(guest.getByText('8.0', { exact: true })).toBeVisible()
    await expect(card(page, 5)).toHaveAttribute('aria-pressed', 'false')

    await guest.getByRole('button', { name: 'Clear votes' }).click()
    for (const client of [guest, page]) {
      await expect(client.getByText('0 of 2 voted')).toBeVisible()
      await expect(client.getByRole('button', { pressed: true })).toHaveCount(0)
      await expect(client.getByRole('button', { name: 'Clear votes' })).toBeDisabled()
    }
    await card(guest, 8).click()
    await expect(page.getByRole('row', { name: '鈴木 8' })).toBeVisible()
    await guest.getByRole('link', { name: 'Leave' }).click()
    await expect(guest.getByLabel('Your name')).toBeVisible()
    await expect(page.getByText('0 of 1 voted')).toBeVisible()
    await expect(page.getByRole('row', { name: /鈴木/ })).toHaveCount(0)
  } finally {
    await guest.close()
  }
})

test('direct navigation, invalid input and duplicate names recover at the join form', async ({
  page,
  context,
}) => {
  await page.goto('/poker')
  await expect(page).toHaveURL('/')
  const name = page.getByLabel('Your name')
  await name.fill('   ')
  await name.press('Enter')
  await expect(page.getByRole('alert')).toContainText('Enter a visible name')
  await expect(name).toBeFocused()

  const other = await context.newPage()
  await join(other, 'Sam')
  await name.fill(' Sam ')
  await name.press('Enter')
  await expect(page.getByRole('alert')).toContainText('name is in use')
  await expect(name).toHaveValue('Sam')
  await name.fill('Kai')
  await name.press('Enter')
  await expect(page.getByText('0 of 2 voted')).toBeVisible()
  await other.close()
  await expect(page.getByText('0 of 1 voted')).toBeVisible()
})

test('narrow layout, keyboard voting and accessibility of both screens', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (entry) => {
    if (entry.type() === 'error') errors.push(entry.text())
  })
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/')
  await checkAccessibility(page)
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Your name')).toBeFocused()
  await page.keyboard.insertText('A'.repeat(32))
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('Connected')

  await card(page, 233).focus()
  await page.keyboard.press('Space')
  await expect(card(page, 233)).toHaveAttribute('aria-pressed', 'true')
  await checkAccessibility(page)
  for (const width of [320, 375, 768, 1024, 1366]) {
    await page.setViewportSize({ width, height: 780 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    const status = await page.getByRole('status').boundingBox()
    const logo = await page.locator('header .brand').boundingBox()
    if (!status || !logo) throw new Error('Missing connection status or brand')
    expect(logo.x + logo.width).toBeLessThan(status.x)
    await expect(card(page, 233)).toBeInViewport()
  }
  expect(errors).toEqual([])
})

test('rejoins after a stale connection releases the name without replaying votes', async ({ page }) => {
  let finishJoining!: () => void
  const ready = new Promise<void>((resolve) => {
    finishJoining = resolve
  })
  let joins = 0
  const sent: string[] = []
  await page.routeWebSocket('**/ws', (socket) => {
    socket.onMessage(async (raw) => {
      const { type } = JSON.parse(String(raw))
      sent.push(type)
      if (type === 'login') {
        joins++
        if (joins === 2) {
          await socket.close({ code: 4409, reason: 'Previous connection still active' })
          return
        }
        if (joins === 3) await ready
        socket.send(JSON.stringify({ type: 'active-users', data: ['Pat'] }))
        const data = joins === 1 ? [{ username: 'Pat', value: 3 }] : []
        socket.send(JSON.stringify({ type: 'update-selections', data }))
      } else {
        void socket.close({ code: 4001, reason: 'Test interruption' })
      }
    })
  })
  await join(page, 'Pat')
  await expect(card(page, 3)).toHaveAttribute('aria-pressed', 'true')
  await card(page, 8).click()
  await expect(page.getByRole('status')).toHaveText('Reconnecting…')
  await expect(card(page, 8)).toBeDisabled()
  await expect.poll(() => joins).toBe(3)
  finishJoining()
  await expect(page.getByRole('status')).toHaveText('Connected')
  await expect(page.getByRole('button', { pressed: true })).toHaveCount(0)
  expect(sent).toEqual(['login', 'select-number', 'login', 'login'])
})
