// The Wishlist core: data model, seed data and pure helpers.
// Kept identical in shape to the original app so saved lists carry straight over.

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
}
export type Category = { name: string; color: string }
export type WishForm = typeof blankForm

export const STORAGE_KEYS = {
  wishes: 'wishlist-items-v1',
  categories: 'wishlist-categories-v1',
} as const

export const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1000&q=85'
export const CATEGORY_COLORS = ['#c9694e', '#617966', '#7773a2', '#c39a42']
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

export const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value)

export const progressOf = (wish: Wish) => wish.price ? Math.min(100, wish.saved / wish.price * 100) : 0

export function filterWishes(wishes: Wish[], opts: { showPurchased: boolean; activeCategory: string; query: string; sort: string }) {
  let items = wishes.filter(wish => opts.showPurchased ? wish.purchased : !wish.purchased)
  if (opts.activeCategory !== 'Everything') items = items.filter(wish => wish.category === opts.activeCategory)
  const needle = opts.query.trim().toLowerCase()
  if (needle) items = items.filter(wish => [wish.title, wish.category, wish.kind, wish.note, ...wish.tags].join(' ').toLowerCase().includes(needle))
  if (opts.sort === 'Price: low to high') items = [...items].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
  if (opts.sort === 'Most wanted') items = [...items].sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority))
  if (opts.sort === 'Newest first') items = [...items].sort((a, b) => b.id.localeCompare(a.id))
  return items
}

export function totalsOf(wishes: Wish[]) {
  const open = wishes.filter(wish => !wish.purchased)
  const saved = open.reduce((sum, wish) => sum + wish.saved, 0)
  const goal = open.reduce((sum, wish) => sum + (wish.price ?? 0), 0)
  return { open: open.length, granted: wishes.length - open.length, saved, goal, percent: goal ? Math.min(100, saved / goal * 100) : 0 }
}

export function formFromWish(wish: Wish): WishForm {
  return { title: wish.title, category: wish.category, kind: wish.kind, price: wish.price?.toString() ?? '', saved: wish.saved.toString(), image: wish.image, note: wish.note, priority: wish.priority, url: wish.url, tags: wish.tags.join(', ') }
}

export function wishFromForm(form: WishForm, editing: Wish | null): Wish | null {
  const title = form.title.trim()
  if (!title) return null
  return {
    id: editing?.id ?? `w${Date.now()}`, title, category: form.category, kind: form.kind,
    price: form.price ? Math.max(0, Number(form.price)) : null, saved: form.saved ? Math.max(0, Number(form.saved)) : 0,
    image: form.image.trim() || FALLBACK_IMAGE,
    note: form.note.trim(), priority: form.priority, date: editing?.date ?? 'Just now', purchased: editing?.purchased ?? false,
    url: form.url.trim(), tags: form.tags.split(',').map(tag => tag.trim()).filter(Boolean),
  }
}

/** The wish most worth looking at right now: a favourite that is furthest along. */
export function spotlightOrder(wishes: Wish[]) {
  return wishes.filter(wish => !wish.purchased).sort((a, b) =>
    PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || progressOf(b) - progressOf(a))
}
