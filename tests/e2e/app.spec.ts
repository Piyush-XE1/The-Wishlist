import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// A 1×1 picture stands in for the example photos so tests do not depend on the network.
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+7dfwAI0gOuTOwW2QAAAABJRU5ErkJggg==', 'base64')
const SETTINGS = { onboarded: true, name: 'Piyush', theme: 'light', currency: 'INR' }

const errorsByPage = new WeakMap<Page, string[]>()

async function start(page: Page, { settings = SETTINGS as Record<string, unknown> | null, storage = {} as Record<string, unknown>, path = '/' } = {}) {
  const errors: string[] = []
  errorsByPage.set(page, errors)
  page.on('pageerror', error => errors.push(error.message))
  await page.route(/images\.unsplash\.com|example\.com\/.*\.(png|jpe?g)/, route => route.fulfill({ body: PIXEL, contentType: 'image/png' }))
  await page.addInitScript(({ settings, storage }) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    if (!storage['play-intro']) sessionStorage.setItem('wishlist-intro-seen', '1')
    localStorage.clear()
    if (settings) localStorage.setItem('wishlist-settings-v1', JSON.stringify(settings))
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value))
  }, { settings, storage })
  await page.goto(path)
  await expect(page.locator('.app')).toBeVisible()
}

test.afterEach(async ({ page }) => {
  expect(errorsByPage.get(page) ?? [], 'no uncaught errors').toEqual([])
})

const card = (page: Page, title: string) => page.locator('article.card', { has: page.getByRole('heading', { name: title, exact: true }) })
const toast = (page: Page) => page.locator('.toast').last()
async function newWish(page: Page) {
  const dock = page.locator('.dock')
  if (await dock.isVisible()) await dock.getByRole('button', { name: 'New wish' }).click()
  else await page.locator('.topbar').getByRole('button', { name: 'New wish' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
}
async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, 'page should not scroll sideways').toBeLessThanOrEqual(0)
}

test('first run asks for a name and currency, then remembers them', async ({ page }) => {
  await start(page, { settings: null })
  await expect(page.getByText('What should we call you?')).toBeVisible()
  await page.getByPlaceholder('Your first name').fill('Asha')
  await page.locator('.welcome select').selectOption('EUR')
  await page.getByRole('button', { name: 'Open my list' }).click()
  await expect(page.locator('.welcome')).toHaveCount(0)
  await expect(page.locator('.title-kicker')).toHaveText('Asha’s')
  await expect(card(page, 'A proper reading chair').locator('.tag')).toContainText('€680')
  await page.reload()
  await expect(page.locator('.welcome')).toHaveCount(0)
  await expect(page.locator('.title-kicker')).toHaveText('Asha’s')
})

test('the front page reads well and fits the screen', async ({ page }) => {
  await start(page)
  await expect(page.getByRole('heading', { name: 'Piyush’s wishlist' })).toBeVisible()
  await expect(page.locator('.ledger').getByRole('img', { name: '₹1,284' })).toBeVisible()
  await expect(page.locator('.lede')).toContainText('Six things worth waiting for')
  await expect(page.locator('article.card')).toHaveCount(6)
  // The page starts at the top (nothing scrolls it on load).
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await noSideScroll(page)
})

test('adding a wish puts it first, with the right details, and it survives a reload', async ({ page }) => {
  await start(page)
  await newWish(page)
  await page.getByRole('button', { name: 'Add to my list' }).click()
  await expect(page.getByRole('alert')).toHaveText('Give your wish a name.')
  await page.getByPlaceholder('A proper reading chair').fill('Noise-cancelling headphones')
  await page.locator('input[name="price"]').fill('24,990')
  await page.locator('input[name="saved"]').fill('5000')
  await page.getByRole('dialog').getByRole('button', { name: 'The big ones' }).click()
  await page.getByRole('button', { name: 'Really want' }).click()
  await page.getByRole('button', { name: /Details/ }).click()
  await page.getByPlaceholder('https://', { exact: true }).fill('example.com/headphones')
  await noSideScroll(page)
  await page.getByRole('button', { name: 'Add to my list' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('article.card').first().getByRole('heading')).toHaveText('Noise-cancelling headphones')
  const fresh = card(page, 'Noise-cancelling headphones')
  await expect(fresh.locator('.tag')).toHaveText('₹24,990')
  await expect(fresh.locator('.money-line')).toContainText('20%')
  await expect(fresh.locator('.card-no')).toHaveText('No.007')
  await page.reload()
  await fresh.locator('.card-hit').click()
  const detail = page.getByRole('dialog')
  await expect(detail.locator('.fact', { hasText: 'Added' })).toContainText('Today')
  await expect(detail.locator('.fact', { hasText: 'Wanted' })).toContainText('Really want')
  await expect(detail.getByRole('link', { name: /example\.com/ })).toHaveAttribute('href', 'https://example.com/headphones')
  await expect(detail.locator('.fact', { hasText: 'Still to go' })).toContainText('₹19,990')
})

test('putting money aside updates the ruler, keeps a receipt and can be undone', async ({ page }) => {
  await start(page)
  const chair = card(page, 'A proper reading chair')
  await chair.getByRole('button', { name: /Put money aside/ }).click()
  const slip = page.getByRole('dialog')
  await expect(slip.getByRole('button', { name: 'Enter an amount' })).toBeDisabled()
  await slip.getByRole('button', { name: '+₹100' }).click()
  await slip.getByRole('button', { name: '+₹100' }).click()
  await expect(slip.getByLabel('Amount')).toHaveValue('200')
  await expect(slip.locator('.slip-preview')).toContainText('₹440 of ₹680')
  await slip.getByRole('button', { name: 'Put ₹200 aside' }).click()
  await expect(toast(page)).toContainText('50% of the way to A proper reading chair')
  await expect(chair.locator('.money-line')).toContainText('₹440')
  await expect(page.locator('.ledger').getByRole('img', { name: '₹1,484' })).toBeVisible()
  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect(chair.locator('.money-line')).toContainText('₹240')
  // Typed amounts with separators work too, and the receipt lists them.
  await chair.getByRole('button', { name: /Put money aside/ }).click()
  await page.getByLabel('Amount').fill('1,00')
  await page.getByLabel('Amount').press('Enter')
  await chair.locator('.card-hit').click()
  await expect(page.locator('.receipt')).toContainText('+₹100')
  await page.getByRole('button', { name: /Take back ₹100/ }).click()
  await expect(page.locator('.receipt')).toContainText('Nothing put aside')
  await expect(page.locator('.receipt-total')).toContainText('₹240')
})

test('saving the rest marks it fully saved; getting it stamps it and moves it to Got', async ({ page }) => {
  await start(page)
  const chair = card(page, 'A proper reading chair')
  await chair.getByRole('button', { name: /Put money aside/ }).click()
  await page.getByRole('button', { name: 'The rest' }).click()
  await expect(page.getByLabel('Amount')).toHaveValue('440')
  await page.getByRole('button', { name: 'Put ₹440 aside' }).click()
  await expect(toast(page)).toContainText('fully saved for')
  await expect(chair.locator('.ready-band')).toHaveText('Fully saved')
  await expect(page.locator('.lede')).toContainText('Two are fully saved')
  await chair.locator('.card-hit').click()
  await page.getByRole('dialog').getByRole('button', { name: 'I got it' }).click()
  await expect(page.getByRole('dialog').locator('.stamp')).toContainText('Got it')
  await page.keyboard.press('Escape')
  await expect(card(page, 'A proper reading chair')).toHaveCount(0)
  await page.getByRole('button', { name: 'Got 1' }).click()
  await expect(card(page, 'A proper reading chair').locator('.stamp')).toBeVisible()
  await page.getByRole('button', { name: 'Wanted 5' }).click()
  await expect(page.locator('article.card')).toHaveCount(5)
})

test('editing and deleting a wish, with undo putting it back in place', async ({ page }) => {
  await start(page)
  await card(page, 'The little blue vase').locator('.card-hit').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Edit' }).click()
  const title = page.getByPlaceholder('A proper reading chair')
  await expect(title).toHaveValue('The little blue vase')
  await title.fill('The little green vase')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(card(page, 'The little green vase')).toBeVisible()
  await expect(page.locator('.sheet')).toHaveCount(0)
  const order = async () => page.locator('article.card h3').allTextContents()
  const before = await order()
  await card(page, 'The little green vase').locator('.card-hit').click()
  await page.locator('.detail-actions').getByRole('button', { name: 'Delete' }).click()
  const confirm = page.getByRole('dialog', { name: 'Delete The little green vase?' })
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(card(page, 'The little green vase')).toHaveCount(0)
  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect(card(page, 'The little green vase')).toBeVisible()
  expect(await order()).toEqual(before)
})

test('collections can be made, renamed and deleted without losing wishes', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'New collection' }).click()
  await page.getByPlaceholder('Birthday ideas').fill('For the home')
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByRole('alert')).toContainText('already have')
  await page.getByPlaceholder('Birthday ideas').fill('Gifts')
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByRole('tab', { name: /Gifts/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.empty')).toContainText('Nothing in Gifts yet')
  // Rename "For the home" and check its wishes follow.
  await page.getByRole('tab', { name: /For the home/ }).click()
  await page.getByRole('button', { name: 'Edit the For the home collection' }).click()
  await page.getByRole('dialog').locator('input').first().fill('Home')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('tab', { name: /^Home/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('article.card')).toHaveCount(2)
  // Delete it, moving its wishes to Gifts.
  await page.getByRole('button', { name: 'Edit the Home collection' }).click()
  await page.getByRole('button', { name: /Delete this collection/ }).click()
  await page.getByRole('dialog').locator('select').selectOption('Gifts')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('tab', { name: /^Home/ })).toHaveCount(0)
  await page.getByRole('tab', { name: /Gifts/ }).click()
  await expect(page.locator('article.card')).toHaveCount(2)
  await page.reload()
  await expect(page.getByRole('tab', { name: /Gifts/ })).toContainText('2')
})

test('search finds by title, note and tag, and says when nothing matches', async ({ page }) => {
  await start(page)
  await page.locator('.topbar').getByRole('button', { name: 'Search' }).click()
  const box = page.getByLabel('Search wishes')
  await expect(box).toBeFocused()
  await box.fill('kyoto')
  await expect(page.locator('article.card')).toHaveCount(1)
  await box.fill('ceramics')
  await expect(page.locator('article.card h3')).toHaveText(['The little blue vase'])
  await box.fill('zzz')
  await expect(page.locator('.empty')).toContainText('Nothing matches “zzz”')
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page.locator('article.card')).toHaveCount(6)
  await page.getByRole('button', { name: 'Close search' }).click()
  await expect(box).toHaveCount(0)
})

test('sorting by price puts the cheapest first and someday wishes last', async ({ page }) => {
  await start(page)
  await page.locator('.toolbar select').selectOption('Price: low to high')
  await expect(page.locator('article.card h3')).toHaveText(['The little blue vase', 'A proper reading chair', 'A slow weekend in Kyoto', 'A camera for everyday', 'Learn to make pasta', 'A garden, even a tiny one'])
})

test('settings change the currency, the look and the name', async ({ page }) => {
  await start(page)
  await page.locator('.topbar').getByRole('button', { name: /Settings/ }).click()
  const sheet = page.getByRole('dialog')
  await sheet.locator('select').first().selectOption('USD')
  await sheet.getByRole('button', { name: 'Night' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const name = sheet.getByPlaceholder('So the list can be yours')
  await name.fill('Mira')
  await name.press('Enter')
  await noSideScroll(page)
  await page.keyboard.press('Escape')
  await expect(page.locator('.ledger').getByRole('img', { name: '$1,284' })).toBeVisible()
  await expect(page.locator('.title-kicker')).toHaveText('Mira’s')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('a backup restores everything it saved', async ({ page }) => {
  await start(page)
  await card(page, 'A proper reading chair').getByRole('button', { name: /Put money aside/ }).click()
  await page.getByLabel('Amount').fill('60')
  await page.getByLabel('Amount').press('Enter')
  await page.locator('.topbar').getByRole('button', { name: /Settings/ }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Save a backup/ }).click()
  const file = await (await download).path()
  await page.keyboard.press('Escape')
  // Wipe the list, then restore it.
  await page.evaluate(() => { localStorage.setItem('wishlist-items-v1', '[]'); localStorage.removeItem('wishlist-ledger-v1') })
  await page.reload()
  await expect(page.locator('article.card')).toHaveCount(0)
  await page.locator('.topbar').getByRole('button', { name: /Settings/ }).click()
  await page.locator('input[type="file"][accept*="json"]').setInputFiles(file)
  await expect(toast(page)).toContainText('Restored 6 wishes')
  await expect(card(page, 'A proper reading chair').locator('.money-line')).toContainText('₹300')
  await card(page, 'A proper reading chair').locator('.card-hit').click()
  await expect(page.locator('.receipt')).toContainText('+₹60')
})

test('a broken file is refused politely', async ({ page }) => {
  await start(page)
  await page.locator('.topbar').getByRole('button', { name: /Settings/ }).click()
  await page.locator('input[type="file"][accept*="json"]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{oops') })
  await expect(toast(page)).toContainText('not a wishlist backup')
  await expect(page.locator('article.card')).toHaveCount(6)
})

test('sharing a link into the site opens a filled-in wish', async ({ page }) => {
  await start(page, { path: '/?share-title=Desk%20lamp&share-text=Look%20https%3A%2F%2Fshop.example.com%2Flamp' })
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByPlaceholder('A proper reading chair')).toHaveValue('Desk lamp')
  await expect(dialog.getByPlaceholder('https://', { exact: true })).toHaveValue('https://shop.example.com/lamp')
  expect(page.url()).not.toContain('share-title')
})

test('links straight to a wish open it', async ({ page }) => {
  await start(page, { path: '/?open=w2' })
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'A slow weekend in Kyoto' })).toBeVisible()
})

test('a transfer link brings wishes over from another device', async ({ page, browser }) => {
  await start(page)
  await page.locator('.topbar').getByRole('button', { name: /Settings/ }).click()
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined)
  const link = await page.evaluate(async () => {
    const wishes = [{ id: 'wX', title: 'A kayak', category: 'Water', kind: 'Object', price: 900, saved: 0, image: '', note: '', priority: 'Low', date: 'Today', purchased: false, url: '', tags: [] }]
    const bytes = new TextEncoder().encode(JSON.stringify({ w: wishes, c: [{ name: 'Water', color: '#3f6f8f' }] }))
    let binary = ''
    bytes.forEach(byte => { binary += String.fromCharCode(byte) })
    return `${location.origin}/#import=j${btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`
  })
  const other = await browser.newPage()
  await start(other, { path: link.replace(/^https?:\/\/[^/]+/, '') })
  await expect(other.locator('.toast').last()).toContainText('Brought over 1 wish')
  await expect(card(other, 'A kayak')).toBeVisible()
  await expect(other.getByRole('tab', { name: /Water/ })).toBeVisible()
  await other.close()
})

test('a list saved by the first version still works', async ({ page }) => {
  const old = [
    { id: 'w1700000000000', title: 'Older thing', category: 'For the home', kind: 'Object', price: 100, saved: 10, image: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1000&q=85', note: '', priority: 'Medium', date: 'Just now', purchased: false, url: '', tags: [] },
    { id: 'w1800000000000', title: 'Newer thing', category: 'Gone collection', kind: 'Object', price: null, saved: 0, image: '', note: '', priority: 'Low', date: 'Just now', purchased: false, url: '', tags: [] },
    { title: 'Broken entry with no id', price: 'abc' },
    null,
  ]
  // An entry with no id gets a fresh one, so it counts as just added.
  await start(page, { storage: { 'wishlist-items-v1': old, 'wishlist-categories-v1': [{ name: 'For the home', color: '#c9694e' }] } })
  await expect(page.locator('article.card h3')).toHaveText(['Broken entry with no id', 'Newer thing', 'Older thing'])
  // The old placeholder photo is shown as a typeset cover instead.
  await expect(card(page, 'Older thing').locator('.cover')).toBeVisible()
  await expect(page.getByRole('tab', { name: /Gone collection/ })).toBeVisible()
})

test('unreadable storage does not stop the app from opening', async ({ page }) => {
  await start(page, { storage: { 'wishlist-items-v1': '{not json', 'wishlist-categories-v1': '"nope"', 'wishlist-reminders-v1': '[[[', 'wishlist-ledger-v1': 'x' } })
  await expect(page.locator('article.card')).toHaveCount(6)
})

test('a damaged money log is cleaned up instead of breaking a wish', async ({ page }) => {
  await start(page, { storage: { 'wishlist-ledger-v1': { w1: 5, w2: [{ amount: 'x' }, { amount: 50, at: 1 }] } } })
  await card(page, 'A proper reading chair').locator('.card-hit').click()
  await expect(page.locator('.receipt')).toContainText('Nothing put aside')
  await page.keyboard.press('Escape')
  await card(page, 'A proper reading chair').getByRole('button', { name: /Put money aside/ }).click()
  await page.getByLabel('Amount').fill('10')
  await page.getByLabel('Amount').press('Enter')
  await expect(card(page, 'A proper reading chair').locator('.money-line')).toContainText('₹250')
})

test('a reminder can be set on a wish', async ({ page }) => {
  await start(page)
  await card(page, 'A camera for everyday').locator('.card-hit').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Edit' }).click()
  // It has a note already, so the details are open.
  await expect(page.getByRole('button', { name: /Details/ })).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('switch', { name: 'Remind me about this' }).click()
  await page.getByRole('button', { name: 'Monthly' }).click()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(toast(page)).toContainText('Saved')
  await card(page, 'A camera for everyday').locator('.card-hit').click()
  await expect(page.getByRole('dialog').locator('.fact', { hasText: 'Reminder' })).toContainText('every month')
})

test('sheets close with Escape and the scrim, and the page scrolls again', async ({ page }) => {
  await start(page)
  await card(page, 'A slow weekend in Kyoto').locator('.card-hit').click()
  await expect(page.locator('body')).toHaveClass(/locked/)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('body')).not.toHaveClass(/locked/)
  await newWish(page)
  await page.locator('.scrim').click({ position: { x: 10, y: 10 } })
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('a tap right after a sheet closes reaches the page, not the closing sheet', async ({ page }) => {
  await start(page)
  await card(page, 'A slow weekend in Kyoto').locator('.card-hit').click()
  await page.keyboard.press('Escape')
  // No waiting for the slide-out: the next tap must open the next wish straight away.
  await card(page, 'Learn to make pasta').locator('.card-hit').click({ force: true })
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Learn to make pasta' })).toBeVisible()
})

test('the got view and empty states guide the way back', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Got 0' }).click()
  await expect(page.locator('.empty')).toContainText('Nothing here yet')
  await page.getByRole('button', { name: 'See what you want' }).click()
  await expect(page.locator('article.card')).toHaveCount(6)
})

test('the film strip shows what is next up, opens a wish and gathers light for the first one', async ({ page }) => {
  await start(page)
  const strip = page.locator('.strip')
  await expect(strip.locator('.frame')).toHaveCount(6)
  await strip.getByRole('button', { name: 'Open A camera for everyday' }).click()
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'A camera for everyday' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('.strip-cta').getByRole('button', { name: /Gather light for/ }).click()
  await expect(page.getByRole('dialog').getByLabel('Amount')).toBeVisible()
  await noSideScroll(page)
})

test('closing the wish board with something typed asks before throwing it away', async ({ page }) => {
  await start(page)
  await newWish(page)
  await page.getByPlaceholder('A proper reading chair').fill('A record player')
  await expect(page.locator('.board-frame-title')).toHaveText('A record player')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alert')).toContainText('Discard this wish?')
  await page.getByRole('button', { name: 'Keep editing' }).click()
  await expect(page.getByPlaceholder('A proper reading chair')).toHaveValue('A record player')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Discard', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(card(page, 'A record player')).toHaveCount(0)
})

test('the start animation plays once, can be tapped away, and then the list works', async ({ page }) => {
  await start(page, { storage: { 'play-intro': '1' } })
  const intro = page.locator('.intro')
  await expect(intro).toBeVisible()
  await expect(intro.getByRole('heading', { name: 'The Wishlist' })).toBeVisible()
  await intro.click()
  await expect(intro).toHaveCount(0)
  await card(page, 'A proper reading chair').locator('.card-hit').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.locator('.app')).toBeVisible()
  await expect(page.locator('.intro')).toHaveCount(0)
})

test('the start animation ends by itself', async ({ page }) => {
  await start(page, { storage: { 'play-intro': '1' } })
  await expect(page.locator('.intro')).toBeVisible()
  await expect(page.locator('.intro')).toHaveCount(0, { timeout: 5000 })
})
