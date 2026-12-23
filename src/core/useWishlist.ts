import { useCallback, useMemo, useState } from 'react'
import { CATEGORY_COLORS, STORAGE_KEYS, defaultCategories, defaultWishes, filterWishes, totalsOf } from './model'
import type { Category, Wish } from './model'

function load<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback } catch { return fallback }
}

export type SavingsResult = { before: number; after: number; funded: boolean }

/** All of the wishlist's state and the operations on it. Same rules and storage as the original app. */
export function useWishlist(onStorageError: (message: string) => void) {
  const [wishes, setWishes] = useState<Wish[]>(() => load(STORAGE_KEYS.wishes, defaultWishes))
  const [categories, setCategories] = useState<Category[]>(() => load(STORAGE_KEYS.categories, defaultCategories))
  const [activeCategory, setActiveCategory] = useState('Everything')
  const [showPurchased, setShowPurchased] = useState(false)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('Newest first')

  const persistWishes = useCallback((next: Wish[]) => {
    setWishes(next)
    try { localStorage.setItem(STORAGE_KEYS.wishes, JSON.stringify(next)) } catch { onStorageError('This image may be too large to save in this browser.') }
  }, [onStorageError])

  const filtered = useMemo(() => filterWishes(wishes, { showPurchased, activeCategory, query, sort }), [wishes, activeCategory, showPurchased, query, sort])
  const totals = useMemo(() => totalsOf(wishes), [wishes])

  const upsertWish = (wish: Wish, isEdit: boolean) =>
    persistWishes(isEdit ? wishes.map(item => item.id === wish.id ? wish : item) : [wish, ...wishes])

  /** Returns the new collection name, or null when the name is empty or already taken. */
  const addCategory = (rawName: string) => {
    const name = rawName.trim()
    if (!name || categories.some(category => category.name.toLowerCase() === name.toLowerCase())) return null
    const next = [...categories, { name, color: CATEGORY_COLORS[categories.length % 4] }]
    setCategories(next)
    localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(next))
    setActiveCategory(name)
    return name
  }

  const togglePurchased = (wish: Wish) =>
    persistWishes(wishes.map(item => item.id === wish.id ? { ...item, purchased: !item.purchased } : item))

  const removeWish = (wish: Wish) => persistWishes(wishes.filter(item => item.id !== wish.id))

  const addSavings = (wish: Wish, amount: number): SavingsResult | null => {
    if (!(amount > 0)) return null
    const current = wishes.find(item => item.id === wish.id) ?? wish
    const after = current.saved + amount
    persistWishes(wishes.map(item => item.id === wish.id ? { ...item, saved: after } : item))
    return { before: current.saved, after, funded: current.price !== null && after >= current.price && current.saved < current.price }
  }

  /** Replace everything at once (backup import). */
  const replaceAll = (nextWishes: Wish[], nextCategories: Category[]) => {
    persistWishes(nextWishes)
    setCategories(nextCategories)
    localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(nextCategories))
  }

  return {
    wishes, categories, filtered, totals,
    activeCategory, setActiveCategory, showPurchased, setShowPurchased, query, setQuery, sort, setSort,
    upsertWish, addCategory, togglePurchased, removeWish, addSavings, replaceAll,
  }
}
export type Wishlist = ReturnType<typeof useWishlist>
