import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CATEGORY_COLORS, STORAGE_KEYS, defaultCategories, defaultWishes, filterWishes, isFunded, sanitizeCategories, sanitizeWishes, totalsOf } from './model'
import type { Category, Wish } from './model'

export const LEDGER_KEY = 'wishlist-ledger-v1'
export type Deposit = { amount: number; at: number }
export type Ledger = Record<string, Deposit[]>

function read(key: string): unknown {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : undefined } catch { return undefined }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}

/** Only well-formed deposits survive: a damaged ledger must not break the app or the totals. */
export function sanitizeLedger(raw: unknown): Ledger {
  const out: Ledger = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [id, entries] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(entries)) continue
    const clean = entries.filter((entry): entry is Deposit => !!entry && typeof entry === 'object'
      && typeof (entry as Deposit).amount === 'number' && Number.isFinite((entry as Deposit).amount) && (entry as Deposit).amount > 0
      && typeof (entry as Deposit).at === 'number' && Number.isFinite((entry as Deposit).at))
    if (clean.length) out[id] = clean
  }
  return out
}

function loadWishes(): Wish[] {
  const raw = read(STORAGE_KEYS.wishes)
  return raw === undefined ? defaultWishes : sanitizeWishes(raw)
}

export type SavingsResult = { before: number; after: number; funded: boolean; deposit: Deposit }

/**
 * All of the wishlist's state and the operations on it. Same rules and storage as the original app.
 * Every change goes through refs that always hold the latest committed state, so actions coming
 * from notifications, widgets, toasts ("Undo") or quick double taps never work on stale data.
 */
export function useWishlist(onStorageError: (message: string) => void) {
  const [wishes, setWishesState] = useState<Wish[]>(loadWishes)
  const [categories, setCategoriesState] = useState<Category[]>(() => sanitizeCategories(read(STORAGE_KEYS.categories) ?? defaultCategories, wishes))
  const [ledger, setLedgerState] = useState<Ledger>(() => sanitizeLedger(read(LEDGER_KEY)))
  const [activeCategory, setActiveCategory] = useState('Everything')
  const [showPurchased, setShowPurchased] = useState(false)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('Newest first')

  const wishesRef = useRef(wishes)
  const categoriesRef = useRef(categories)
  const ledgerRef = useRef(ledger)
  const errorRef = useRef(onStorageError)
  errorRef.current = onStorageError

  const commitWishes = useCallback((next: Wish[]) => {
    const previous = wishesRef.current
    wishesRef.current = next
    setWishesState(next)
    if (!write(STORAGE_KEYS.wishes, next)) {
      // Keep what is on screen in step with what is saved.
      wishesRef.current = previous
      setWishesState(previous)
      errorRef.current('Your phone’s storage for this app is full. Try a smaller picture.')
      return false
    }
    return true
  }, [])
  const commitCategories = useCallback((next: Category[]) => {
    categoriesRef.current = next
    setCategoriesState(next)
    write(STORAGE_KEYS.categories, next)
  }, [])
  const commitLedger = useCallback((next: Ledger) => {
    ledgerRef.current = next
    setLedgerState(next)
    write(LEDGER_KEY, next)
  }, [])

  // Another tab or window changed the list: follow it.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEYS.wishes) { const next = loadWishes(); wishesRef.current = next; setWishesState(next) }
      if (event.key === STORAGE_KEYS.categories) { const next = sanitizeCategories(read(STORAGE_KEYS.categories), wishesRef.current); categoriesRef.current = next; setCategoriesState(next) }
      if (event.key === LEDGER_KEY) { const next = sanitizeLedger(read(LEDGER_KEY)); ledgerRef.current = next; setLedgerState(next) }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const filtered = useMemo(() => filterWishes(wishes, { showPurchased, activeCategory, query, sort }), [wishes, activeCategory, showPurchased, query, sort])
  const totals = useMemo(() => totalsOf(wishes), [wishes])
  const byId = useCallback((id: string | null | undefined) => (id ? wishesRef.current.find(wish => wish.id === id) : undefined) ?? null, [])

  const ensureCategory = (name: string) => {
    if (!categoriesRef.current.some(category => category.name === name)) commitCategories([...categoriesRef.current, { name, color: CATEGORY_COLORS[categoriesRef.current.length % CATEGORY_COLORS.length] }])
  }

  const upsertWish = useCallback((wish: Wish) => {
    const current = wishesRef.current
    const exists = current.some(item => item.id === wish.id)
    ensureCategory(wish.category)
    return commitWishes(exists ? current.map(item => item.id === wish.id ? wish : item) : [wish, ...current])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commitWishes])

  /** Returns the new collection name, or null when the name is empty or already taken. */
  const addCategory = useCallback((rawName: string) => {
    const name = rawName.trim()
    const current = categoriesRef.current
    if (!name || name.toLowerCase() === 'everything' || current.some(category => category.name.toLowerCase() === name.toLowerCase())) return null
    commitCategories([...current, { name, color: CATEGORY_COLORS[current.length % CATEGORY_COLORS.length] }])
    setActiveCategory(name)
    return name
  }, [commitCategories])

  /** Rename a collection and move its wishes with it. Returns false when the name is taken or empty. */
  const renameCategory = useCallback((from: string, rawTo: string, color?: string) => {
    const to = rawTo.trim()
    const current = categoriesRef.current
    if (!to || to.toLowerCase() === 'everything' || current.some(category => category.name !== from && category.name.toLowerCase() === to.toLowerCase())) return false
    commitCategories(current.map(category => category.name === from ? { name: to, color: color ?? category.color } : category))
    if (from !== to) commitWishes(wishesRef.current.map(wish => wish.category === from ? { ...wish, category: to } : wish))
    setActiveCategory(active => active === from ? to : active)
    return true
  }, [commitCategories, commitWishes])

  /** Delete a collection; its wishes move to `moveTo`. The last collection cannot be removed. */
  const removeCategory = useCallback((name: string, moveTo: string) => {
    const current = categoriesRef.current
    if (current.length <= 1 || name === moveTo || !current.some(category => category.name === moveTo)) return false
    commitWishes(wishesRef.current.map(wish => wish.category === name ? { ...wish, category: moveTo } : wish))
    commitCategories(current.filter(category => category.name !== name))
    setActiveCategory(active => active === name ? 'Everything' : active)
    return true
  }, [commitCategories, commitWishes])

  const setPurchased = useCallback((id: string, purchased: boolean) => {
    commitWishes(wishesRef.current.map(item => item.id === id ? { ...item, purchased } : item))
  }, [commitWishes])
  const togglePurchased = useCallback((wish: Wish) => {
    const current = wishesRef.current.find(item => item.id === wish.id)
    if (current) setPurchased(current.id, !current.purchased)
  }, [setPurchased])

  const removeWish = useCallback((wish: Wish) => {
    const current = wishesRef.current
    const index = current.findIndex(item => item.id === wish.id)
    if (index < 0) return null
    const removed = current[index]
    const deposits = ledgerRef.current[removed.id]
    commitWishes(current.filter(item => item.id !== wish.id))
    if (deposits) { const next = { ...ledgerRef.current }; delete next[removed.id]; commitLedger(next) }
    /** Put it back exactly where it was. */
    return () => {
      const now = wishesRef.current
      if (now.some(item => item.id === removed.id)) return
      commitWishes([...now.slice(0, index), removed, ...now.slice(index)])
      if (deposits) commitLedger({ ...ledgerRef.current, [removed.id]: deposits })
    }
  }, [commitWishes, commitLedger])

  const addSavings = useCallback((wishId: string, amount: number): SavingsResult | null => {
    if (!(amount > 0) || !Number.isFinite(amount)) return null
    const current = wishesRef.current.find(item => item.id === wishId)
    if (!current) return null
    const after = Math.round((current.saved + amount) * 100) / 100
    const updated = { ...current, saved: after }
    if (!commitWishes(wishesRef.current.map(item => item.id === wishId ? updated : item))) return null
    const deposit = { amount, at: Date.now() }
    commitLedger({ ...ledgerRef.current, [wishId]: [...(ledgerRef.current[wishId] ?? []), deposit] })
    return { before: current.saved, after, funded: isFunded(updated) && !isFunded(current), deposit }
  }, [commitWishes, commitLedger])

  /** Take back one deposit (the "Undo" on a savings toast, or a slip in the ledger). */
  const undoDeposit = useCallback((wishId: string, deposit: Deposit) => {
    const current = wishesRef.current.find(item => item.id === wishId)
    if (!current) return
    const entries = ledgerRef.current[wishId] ?? []
    const at = entries.findIndex(entry => entry.at === deposit.at && entry.amount === deposit.amount)
    if (at < 0) return
    commitWishes(wishesRef.current.map(item => item.id === wishId ? { ...item, saved: Math.max(0, Math.round((item.saved - deposit.amount) * 100) / 100) } : item))
    commitLedger({ ...ledgerRef.current, [wishId]: entries.filter((_, index) => index !== at) })
  }, [commitWishes, commitLedger])

  /** Replace everything at once (restoring a backup). */
  const replaceAll = useCallback((nextWishes: Wish[], nextCategories: Category[], nextLedger: Ledger = {}) => {
    const clean = sanitizeWishes(nextWishes)
    commitWishes(clean)
    commitCategories(sanitizeCategories(nextCategories, clean))
    commitLedger(sanitizeLedger(nextLedger))
    setActiveCategory('Everything')
  }, [commitWishes, commitCategories, commitLedger])

  /** Swap pictures in place (photos moved out of storage into files). Only wishes still holding the old value change. */
  const setImages = useCallback((images: Record<string, { from: string; to: string }>) => {
    let changed = false
    const next = wishesRef.current.map(wish => {
      const swap = images[wish.id]
      if (!swap || wish.image !== swap.from) return wish
      changed = true
      return { ...wish, image: swap.to }
    })
    if (changed) commitWishes(next)
  }, [commitWishes])

  /** Add wishes that are not here yet (a transfer link). Returns how many were new. */
  const mergeIn = useCallback((incoming: Wish[], incomingCategories: Category[]) => {
    const have = new Set(wishesRef.current.map(wish => wish.id))
    const fresh = sanitizeWishes(incoming).filter(wish => !have.has(wish.id))
    if (!fresh.length) return 0
    const next = [...fresh, ...wishesRef.current]
    commitWishes(next)
    commitCategories(sanitizeCategories([...categoriesRef.current, ...incomingCategories], next))
    return fresh.length
  }, [commitWishes, commitCategories])

  return {
    wishes, categories, ledger, filtered, totals, byId,
    activeCategory, setActiveCategory, showPurchased, setShowPurchased, query, setQuery, sort, setSort,
    upsertWish, addCategory, renameCategory, removeCategory, togglePurchased, setPurchased, removeWish, addSavings, undoDeposit, replaceAll, mergeIn, setImages,
  }
}
export type Wishlist = ReturnType<typeof useWishlist>
