// The Wishlist core: data model, seed data and pure helpers.
// Same shape and storage keys as the original app, so saved lists carry straight over.
// `createdAt` is new and optional: older wishes simply do not have it.

export type Wish = {
  id: string
  title: string
  category: string
  kind: string
  price: number | null
  saved: number
  image: string
  note: string
  priority: string
  date: string
  purchased: boolean
  url: string
  tags: string[]
  createdAt?: number
}
export type Category = { name: string; color: string }
export type WishForm = typeof blankForm

export const STORAGE_KEYS = {
  wishes: 'wishlist-items-v1',
  categories: 'wishlist-categories-v1',
} as const

/** The picture the first version gave wishes without one. It is treated as "no picture" now. */
export const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1000&q=85'
export const CATEGORY_COLORS = ['#c9694e', '#617966', '#7773a2', '#c39a42', '#3f6f8f', '#9a5b7a']
export const KINDS = ['Object', 'Somewhere', 'An afternoon', 'A someday', 'A milestone', 'Other']
export const PRIORITIES = ['High', 'Medium', 'Low']
export const SORTS = ['Newest first', 'Price: low to high', 'Most wanted'] as const
export type Sort = (typeof SORTS)[number]

export const defaultCategories: Category[] = [
  { name: 'For the home', color: '#c9694e' },
  { name: 'Little adventures', color: '#617966' },
  { name: 'Someday soon', color: '#7773a2' },
  { name: 'The big ones', color: '#c39a42' },
]

export const defaultWishes: Wish[] = [
  { id: 'w1', title: 'A proper reading chair', category: 'For the home', kind: 'Object', price: 680, saved: 240, image: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=1000&q=85', note: 'The one by &Tradition. In that mossy green.', priority: 'High', date: '2 days ago', purchased: false, url: '', tags: ['Living room', 'Design'] },
  { id: 'w2', title: 'A slow weekend in Kyoto', category: 'Little adventures', kind: 'Somewhere', price: 1200, saved: 450, image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1000&q=85', note: 'No itinerary. Just tiny streets, tea, and time.', priority: 'High', date: 'Last week', purchased: false, url: '', tags: ['Travel', 'With Sam'] },
  { id: 'w3', title: 'The little blue vase', category: 'For the home', kind: 'Object', price: 84, saved: 84, image: 'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=1000&q=85', note: 'Hand-thrown, slightly wonky, completely lovely.', priority: 'Medium', date: '3 weeks ago', purchased: false, url: '', tags: ['Ceramics'] },
  { id: 'w4', title: 'Learn to make pasta', category: 'Someday soon', kind: 'An afternoon', price: null, saved: 0, image: 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=1000&q=85', note: 'A Sunday class, preferably with a long lunch after.', priority: 'Low', date: '1 month ago', purchased: false, url: '', tags: ['Learn something'] },
  { id: 'w5', title: 'A camera for everyday', category: 'The big ones', kind: 'Object', price: 1499, saved: 510, image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=85', note: 'Small enough to bring everywhere. Fujifilm X100VI.', priority: 'Medium', date: '1 month ago', purchased: false, url: '', tags: ['For later'] },
  { id: 'w6', title: 'A garden, even a tiny one', category: 'Someday soon', kind: 'A someday', price: null, saved: 0, image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=1000&q=85', note: 'Somewhere to grow tomatoes and eat breakfast outside.', priority: 'Low', date: '2 months ago', purchased: false, url: '', tags: ['Someday'] },
]

export const blankForm = { title: '', category: 'For the home', kind: 'Object', price: '', saved: '', image: '', note: '', priority: 'Medium', url: '', tags: '' }

// ---------- money ----------
let currency = 'USD'
let locale: string | undefined
/** Set the currency every amount is shown in (an ISO code such as INR or EUR). */
export function setCurrency(code: string, preferredLocale?: string) {
  currency = code
  locale = preferredLocale
}
export const currentCurrency = () => currency

export const money = (value: number) => {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(value)
  } catch {
    return `${currency} ${Math.round(value)}`
  }
}
/** Just the currency sign, for input prefixes. */
export const currencySymbol = () => money(0).replace(/[\d\s.,]/g, '') || currency

/** Sensible one-tap amounts for the current currency. */
export function quickAmounts(code = currency): number[] {
  const big: Record<string, number[]> = {
    INR: [100, 500, 1000, 2000], JPY: [1000, 3000, 5000, 10000], KRW: [10000, 30000, 50000, 100000],
    IDR: [50000, 100000, 250000, 500000], PKR: [500, 1000, 2500, 5000], BDT: [200, 500, 1000, 2000],
    LKR: [1000, 2500, 5000, 10000], NPR: [200, 500, 1000, 2000], PHP: [200, 500, 1000, 2000],
    THB: [100, 300, 500, 1000], HUF: [2000, 5000, 10000, 20000], NGN: [2000, 5000, 10000, 20000],
  }
  return big[code] ?? [10, 25, 50, 100]
}

/** A guess at the visitor's currency from their language setting (en-IN → INR). */
export function guessCurrency(language = typeof navigator === 'undefined' ? 'en-US' : navigator.language): string {
  const region = (language.split('-')[1] ?? '').toUpperCase()
  const euro = ['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK']
  if (euro.includes(region)) return 'EUR'
  const map: Record<string, string> = {
    IN: 'INR', US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', JP: 'JPY', CN: 'CNY', KR: 'KRW', SG: 'SGD',
    AE: 'AED', SA: 'SAR', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', BR: 'BRL', MX: 'MXN', ZA: 'ZAR',
    PK: 'PKR', BD: 'BDT', LK: 'LKR', NP: 'NPR', ID: 'IDR', MY: 'MYR', PH: 'PHP', TH: 'THB', HK: 'HKD', TR: 'TRY',
    NG: 'NGN', KE: 'KES', EG: 'EGP', HU: 'HUF', CZ: 'CZK', IL: 'ILS',
  }
  return map[region] ?? 'USD'
}
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'SGD', 'AED', 'CHF', 'NZD', 'ZAR', 'BRL', 'MXN', 'PKR', 'BDT', 'LKR', 'NPR', 'IDR', 'MYR', 'PHP', 'THB', 'KRW', 'CNY', 'HKD', 'SEK', 'NOK', 'DKK', 'PLN', 'TRY', 'NGN', 'KES']

/** Read an amount typed by a person: "1,200", "₹ 40", "12.5". Anything unreadable is null. */
export function parseAmount(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 ? raw : null
  const cleaned = raw.replace(/[^\d.]/g, '')
  if (!cleaned) return null
  const value = Number.parseFloat(cleaned)
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) / 100 : null
}

export const progressOf = (wish: Wish) => wish.price ? Math.min(100, wish.saved / wish.price * 100) : 0
export const isFunded = (wish: Wish) => wish.price !== null && wish.price > 0 && wish.saved >= wish.price
export const hasPicture = (wish: Pick<Wish, 'image'>) => !!wish.image && wish.image !== FALLBACK_IMAGE

// ---------- time ----------
/** When a wish was made, best effort: the stored time, else the time in its id (w1734...). */
export function createdTime(wish: Wish): number {
  if (wish.createdAt) return wish.createdAt
  const fromId = Number(wish.id.replace(/^w/, ''))
  return fromId > 1e11 ? fromId : 0
}

/** "Today", "3 days ago"… for wishes that know when they were made; the saved label otherwise. */
export function addedLabel(wish: Wish, now = Date.now()): string {
  const at = createdTime(wish)
  if (!at) return wish.date === 'Just now' ? 'A while ago' : wish.date
  const days = Math.floor((startOfDay(now) - startOfDay(at)) / 86_400_000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  if (days < 14) return 'Last week'
  if (days < 31) return `${Math.floor(days / 7)} weeks ago`
  if (days < 62) return 'Last month'
  if (days < 365) return `${Math.floor(days / 30)} months ago`
  return days < 730 ? 'Last year' : `${Math.floor(days / 365)} years ago`
}
const startOfDay = (time: number) => { const date = new Date(time); date.setHours(0, 0, 0, 0); return date.getTime() }

// ---------- lists ----------
export function filterWishes(wishes: Wish[], opts: { showPurchased: boolean; activeCategory: string; query: string; sort: string }) {
  let items = wishes.filter(wish => opts.showPurchased ? wish.purchased : !wish.purchased)
  if (opts.activeCategory !== 'Everything') items = items.filter(wish => wish.category === opts.activeCategory)
  const needle = opts.query.trim().toLowerCase()
  if (needle) items = items.filter(wish => [wish.title, wish.category, wish.kind, wish.note, wish.url, ...wish.tags].join(' ').toLowerCase().includes(needle))
  const order = new Map(wishes.map((wish, index) => [wish.id, index]))
  const byOrder = (a: Wish, b: Wish) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)
  if (opts.sort === 'Price: low to high') items = [...items].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity) || byOrder(a, b))
  if (opts.sort === 'Most wanted') items = [...items].sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || byOrder(a, b))
  // New wishes are added to the front of the list, so list order already reads newest first;
  // timestamps settle anything imported or restored out of order.
  if (opts.sort === 'Newest first') items = [...items].sort((a, b) => (createdTime(b) - createdTime(a)) || byOrder(a, b))
  return items
}

export function totalsOf(wishes: Wish[]) {
  const open = wishes.filter(wish => !wish.purchased)
  const saved = open.reduce((sum, wish) => sum + wish.saved, 0)
  const goal = open.reduce((sum, wish) => sum + (wish.price ?? 0), 0)
  return { open: open.length, granted: wishes.length - open.length, saved, goal, percent: goal ? Math.min(100, saved / goal * 100) : 0, ready: open.filter(isFunded).length }
}
export type Totals = ReturnType<typeof totalsOf>

export function formFromWish(wish: Wish): WishForm {
  return { title: wish.title, category: wish.category, kind: wish.kind, price: wish.price?.toString() ?? '', saved: wish.saved ? wish.saved.toString() : '', image: hasPicture(wish) ? wish.image : '', note: wish.note, priority: wish.priority, url: wish.url, tags: wish.tags.join(', ') }
}

export function wishFromForm(form: WishForm, editing: Wish | null, now = Date.now()): Wish | null {
  const title = form.title.trim()
  if (!title) return null
  const url = form.url.trim()
  return {
    id: editing?.id ?? `w${now}`, title, category: form.category, kind: form.kind,
    price: parseAmount(form.price) || null, saved: parseAmount(form.saved) ?? 0,
    image: form.image.trim(),
    note: form.note.trim(), priority: form.priority, date: editing?.date ?? 'Just now', purchased: editing?.purchased ?? false,
    url: url && !/^[a-z][a-z0-9+.-]*:/i.test(url) ? `https://${url}` : url,
    tags: [...new Set(form.tags.split(',').map(tag => tag.trim()).filter(Boolean))],
    createdAt: editing ? editing.createdAt : now,
  }
}

/** The wish most worth looking at right now: a favourite that is furthest along. */
export function spotlightOrder(wishes: Wish[]) {
  return wishes.filter(wish => !wish.purchased).sort((a, b) =>
    PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || progressOf(b) - progressOf(a))
}

/** Catalogue number shown on each wish: its place in the whole list, oldest first. */
export function catalogueNumbers(wishes: Wish[]) {
  return new Map([...wishes].reverse().map((wish, index) => [wish.id, String(index + 1).padStart(3, '0')]))
}

/** Clean up anything read from storage or a backup so one bad entry cannot break the app. */
export function sanitizeWishes(raw: unknown): Wish[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: Wish[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const wish = item as Partial<Wish>
    const title = typeof wish.title === 'string' ? wish.title.trim() : ''
    if (!title) continue
    let id = typeof wish.id === 'string' && wish.id ? wish.id : `w${Date.now()}${out.length}`
    while (seen.has(id)) id = `${id}x`
    seen.add(id)
    out.push({
      id, title,
      category: typeof wish.category === 'string' && wish.category ? wish.category : defaultCategories[0].name,
      kind: typeof wish.kind === 'string' && wish.kind ? wish.kind : 'Object',
      price: parseAmount(wish.price ?? null) || null,
      saved: parseAmount(wish.saved ?? 0) ?? 0,
      image: typeof wish.image === 'string' ? wish.image : '',
      note: typeof wish.note === 'string' ? wish.note : '',
      priority: PRIORITIES.includes(wish.priority ?? '') ? wish.priority! : 'Medium',
      date: typeof wish.date === 'string' ? wish.date : 'A while ago',
      purchased: !!wish.purchased,
      url: typeof wish.url === 'string' ? wish.url : '',
      tags: Array.isArray(wish.tags) ? wish.tags.filter((tag): tag is string => typeof tag === 'string') : [],
      ...(typeof wish.createdAt === 'number' ? { createdAt: wish.createdAt } : {}),
    })
  }
  return out
}

export function sanitizeCategories(raw: unknown, wishes: Wish[] = []): Category[] {
  const out: Category[] = []
  if (Array.isArray(raw)) for (const item of raw) {
    const name = typeof item?.name === 'string' ? item.name.trim() : ''
    if (!name || out.some(category => category.name.toLowerCase() === name.toLowerCase())) continue
    out.push({ name, color: typeof item.color === 'string' ? item.color : CATEGORY_COLORS[out.length % CATEGORY_COLORS.length] })
  }
  // Every wish needs a collection that exists, or it could never be filtered to.
  for (const wish of wishes) if (!out.some(category => category.name === wish.category)) out.push({ name: wish.category, color: CATEGORY_COLORS[out.length % CATEGORY_COLORS.length] })
  return out.length ? out : defaultCategories
}
