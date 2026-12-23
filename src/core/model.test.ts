import { describe, expect, it } from 'vitest'
import { FALLBACK_IMAGE, addedLabel, blankForm, catalogueNumbers, defaultWishes, filterWishes, formFromWish, guessCurrency, hasPicture, money, parseAmount, quickAmounts, sanitizeCategories, sanitizeWishes, setCurrency, spotlightOrder, totalsOf, wishFromForm } from './model'
import type { Wish } from './model'
import { nextOccurrence } from './settings'

const opts = { showPurchased: false, activeCategory: 'Everything', query: '', sort: 'Newest first' }
const make = (patch: Partial<Wish>): Wish => ({ ...defaultWishes[0], ...patch })

describe('filterWishes', () => {
  it('puts a wish made today ahead of the examples when sorting newest first', () => {
    const fresh = make({ id: `w${Date.UTC(2026, 0, 2)}`, title: 'New', createdAt: Date.UTC(2026, 0, 2) })
    const list = filterWishes([fresh, ...defaultWishes], opts)
    expect(list[0].id).toBe(fresh.id)
    // The examples keep their own order (w1 is the newest of them).
    expect(list.slice(1).map(wish => wish.id)).toEqual(['w1', 'w2', 'w3', 'w4', 'w5', 'w6'])
  })
  it('orders wishes made in the first version by the time in their id', () => {
    const older = make({ id: 'w1700000000000', title: 'Older' })
    const newer = make({ id: 'w1800000000000', title: 'Newer' })
    expect(filterWishes([older, newer], opts).map(wish => wish.title)).toEqual(['Newer', 'Older'])
  })
  it('sorts by price with unpriced wishes last', () => {
    const list = filterWishes(defaultWishes, { ...opts, sort: 'Price: low to high' })
    expect(list.map(wish => wish.price)).toEqual([84, 680, 1200, 1499, null, null])
  })
  it('sorts most wanted first and keeps ties in list order', () => {
    const list = filterWishes(defaultWishes, { ...opts, sort: 'Most wanted' })
    expect(list.map(wish => wish.id)).toEqual(['w1', 'w2', 'w3', 'w5', 'w4', 'w6'])
  })
  it('searches titles, notes and tags, ignoring case', () => {
    expect(filterWishes(defaultWishes, { ...opts, query: 'KYOTO' }).map(wish => wish.id)).toEqual(['w2'])
    expect(filterWishes(defaultWishes, { ...opts, query: 'ceramics' }).map(wish => wish.id)).toEqual(['w3'])
  })
  it('separates wishes still wanted from the ones already had', () => {
    const list = [make({ id: 'a', purchased: true }), make({ id: 'b' })]
    expect(filterWishes(list, { ...opts, showPurchased: true }).map(wish => wish.id)).toEqual(['a'])
    expect(filterWishes(list, opts).map(wish => wish.id)).toEqual(['b'])
  })
  it('filters to one collection', () => {
    expect(filterWishes(defaultWishes, { ...opts, activeCategory: 'For the home' }).map(wish => wish.id)).toEqual(['w1', 'w3'])
  })
})

describe('amounts', () => {
  it('reads amounts the way people type them', () => {
    expect(parseAmount('1,200')).toBe(1200)
    expect(parseAmount('₹ 40')).toBe(40)
    expect(parseAmount('12.505')).toBe(12.51)
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
    expect(parseAmount(Number.NaN)).toBeNull()
  })
  it('never saves NaN from the form', () => {
    const wish = wishFromForm({ ...blankForm, title: 'Thing', price: '--', saved: 'x' }, null, 1)!
    expect(wish.price).toBeNull()
    expect(wish.saved).toBe(0)
  })
  it('formats in the chosen currency', () => {
    setCurrency('INR', 'en-IN')
    expect(money(1500)).toBe('₹1,500')
    expect(quickAmounts()).toEqual([100, 500, 1000, 2000])
    setCurrency('USD', 'en-US')
    expect(money(25)).toBe('$25')
  })
  it('guesses the currency from the language', () => {
    expect(guessCurrency('en-IN')).toBe('INR')
    expect(guessCurrency('de-DE')).toBe('EUR')
    expect(guessCurrency('en')).toBe('USD')
  })
})

describe('the wish form', () => {
  it('trims, dedupes tags, adds https to bare links and stamps the time', () => {
    const wish = wishFromForm({ ...blankForm, title: '  Lamp ', url: 'example.com/lamp', tags: 'a, b, a, ' }, null, 42)!
    expect(wish).toMatchObject({ id: 'w42', title: 'Lamp', url: 'https://example.com/lamp', tags: ['a', 'b'], createdAt: 42, image: '' })
  })
  it('refuses an empty title', () => {
    expect(wishFromForm({ ...blankForm, title: '   ' }, null)).toBeNull()
  })
  it('keeps id, purchase state and time when editing', () => {
    const original = make({ id: 'w9', purchased: true, createdAt: 5 })
    const edited = wishFromForm({ ...formFromWish(original), title: 'Renamed' }, original, 99)!
    expect(edited).toMatchObject({ id: 'w9', purchased: true, createdAt: 5, title: 'Renamed' })
  })
  it('treats the old placeholder picture as no picture', () => {
    expect(hasPicture({ image: FALLBACK_IMAGE })).toBe(false)
    expect(formFromWish(make({ image: FALLBACK_IMAGE })).image).toBe('')
  })
})

describe('dates', () => {
  const day = 86_400_000
  const now = new Date(2026, 5, 15, 12).getTime()
  it('describes when a wish was added', () => {
    expect(addedLabel(make({ createdAt: now - 1000 }), now)).toBe('Today')
    expect(addedLabel(make({ createdAt: now - day }), now)).toBe('Yesterday')
    expect(addedLabel(make({ createdAt: now - 3 * day }), now)).toBe('3 days ago')
    expect(addedLabel(make({ createdAt: now - 20 * day }), now)).toBe('2 weeks ago')
  })
  it('keeps the saved label for wishes without a time', () => {
    expect(addedLabel(make({ date: 'Last week' }), now)).toBe('Last week')
  })
})

describe('totals and order', () => {
  it('adds up what is still wanted', () => {
    expect(totalsOf(defaultWishes)).toMatchObject({ open: 6, granted: 0, saved: 1284, goal: 3463, ready: 1 })
  })
  it('spotlights favourites that are furthest along', () => {
    expect(spotlightOrder(defaultWishes)[0].id).toBe('w2')
  })
  it('numbers the catalogue oldest first', () => {
    const numbers = catalogueNumbers(defaultWishes)
    expect(numbers.get('w6')).toBe('001')
    expect(numbers.get('w1')).toBe('006')
  })
})

describe('reading stored data', () => {
  it('drops broken entries and fixes bad fields', () => {
    const clean = sanitizeWishes([null, 'x', { title: '' }, { id: 'a', title: 'Ok', price: 'NaN', saved: -4, tags: 'no' }, { id: 'a', title: 'Dupe' }])
    expect(clean).toHaveLength(2)
    expect(clean[0]).toMatchObject({ id: 'a', price: null, saved: 0, tags: [], priority: 'Medium' })
    expect(clean[1].id).toBe('ax')
  })
  it('creates collections that wishes point at', () => {
    const categories = sanitizeCategories([{ name: 'Home', color: '#000' }], [make({ category: 'Travel' })])
    expect(categories.map(category => category.name)).toEqual(['Home', 'Travel'])
  })
})

describe('reminders', () => {
  it('moves a past repeating reminder to its next time', () => {
    const next = nextOccurrence({ at: new Date(2026, 0, 1, 9).toISOString(), repeat: 'week' }, new Date(2026, 0, 10, 12))!
    expect(next.getDate()).toBe(15)
    expect(next.getHours()).toBe(9)
  })
  it('keeps monthly reminders on the last day of short months', () => {
    const next = nextOccurrence({ at: new Date(2026, 0, 31, 9).toISOString(), repeat: 'month' }, new Date(2026, 1, 2))!
    expect([next.getMonth(), next.getDate()]).toEqual([1, 28])
  })
  it('drops a one-off reminder once it has passed', () => {
    expect(nextOccurrence({ at: new Date(2020, 0, 1).toISOString(), repeat: 'none' })).toBeNull()
  })
})
