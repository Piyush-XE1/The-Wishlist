import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig } from 'motion/react'
import { Heart, LayoutGrid, Plus, Search, Settings2 } from 'lucide-react'
import { App as CapApp } from '@capacitor/app'
import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { blankForm, catalogueNumbers, formFromWish, guessCurrency, money, parseAmount, progressOf, setCurrency, spotlightOrder, wishFromForm } from './core/model'
import type { Category, Wish, WishForm } from './core/model'
import { useWishlist } from './core/useWishlist'
import type { Deposit } from './core/useWishlist'
import { loadReminders, loadSettings, saveReminders, saveSettings } from './core/settings'
import type { Reminder, Settings, StoredReminder } from './core/settings'
import { WishBridge, isNative } from './native/bridge'
import type { WidgetKind, WidgetPayload } from './native/bridge'
import { feel, setHapticsEnabled, shareText } from './native/feedback'
import { SITE_URL, listenForIntents, shareToForm } from './native/links'
import type { AppIntent } from './native/links'
import { notifyNow, onNotificationAction, openExactAlarmSettings, permissionState, quickSave, requestPermission, syncNotifications } from './native/notifications'
import type { NotificationAction } from './native/notifications'
import { exportBackup, makeTransferLink, parseBackup, readTransferPayload } from './native/backup'
import { cleanPhotos, moveDataPhotos, storePhoto, writeSnapshot } from './native/photos'
import { LocalNotifications } from '@capacitor/local-notifications'
import { Toasts } from './ui/kit'
import type { Toast } from './ui/kit'
import { Masthead, Strip } from './ui/Masthead'
import { Scene } from './ui/Scene'
import { Intro, LogoMark } from './ui/Logo'
import { SplashScreen } from '@capacitor/splash-screen'
import { Catalogue } from './ui/Catalogue'
import { CollectionSheet, ConfirmSheet, SavingsSheet, WishDetailSheet, WishFormSheet } from './ui/Sheets'
import { SettingsSheet, Welcome } from './ui/Settings'

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
const ASKED_KEY = 'wishlist-asked-notifications'

export default function App() {
  // ---------- toasts ----------
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismissToast = useCallback((id: number) => setToasts(list => list.filter(toast => toast.id !== id)), [])
  const announce = useCallback((message: string, tone: Toast['tone'] = 'plain', action?: Toast['action']) => {
    const id = Date.now() + Math.random()
    setToasts(list => [...list.slice(-1), { id, message, tone, action }])
    window.setTimeout(() => dismissToast(id), action ? 6000 : 3200)
  }, [dismissToast])

  // ---------- settings come first: they decide the currency every amount is drawn in ----------
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const update = useCallback((patch: Partial<Settings>) => setSettings(current => { const next = { ...current, ...patch }; saveSettings(next); return next }), [])
  const currency = settings.currency || guessCurrency()
  setCurrency(currency, navigator.language)

  const list = useWishlist(useCallback((message: string) => announce(message, 'warn'), [announce]))
  const { wishes, categories, ledger, totals, setShowPurchased, setActiveCategory, setQuery } = list
  const [reminders, setReminders] = useState<Record<string, StoredReminder>>(loadReminders)
  const remindersRef = useRef(reminders)
  const persistReminders = useCallback((next: Record<string, StoredReminder>) => { remindersRef.current = next; setReminders(next); saveReminders(next) }, [])

  const colors = useMemo(() => new Map(categories.map(category => [category.name, category.color])), [categories])
  const numbers = useMemo(() => catalogueNumbers(wishes), [wishes])

  // ---------- theme + system bars ----------
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => { const media = window.matchMedia('(prefers-color-scheme: dark)'); const on = () => setSystemDark(media.matches); media.addEventListener('change', on); return () => media.removeEventListener('change', on) }, [])
  const theme = settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#120806' : '#f6d199')
    if (isNative) void SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined)
  }, [theme])
  useEffect(() => setHapticsEnabled(settings.haptics), [settings.haptics])

  // ---------- layers ----------
  const [form, setForm] = useState<{ open: boolean; editing: Wish | null; initial: WishForm; reminder: Reminder | null }>({ open: false, editing: null, initial: blankForm, reminder: null })
  const [detailId, setDetailId] = useState<string | null>(null)
  const [savingsId, setSavingsId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [collection, setCollection] = useState<{ open: boolean; editing: Category | null }>({ open: false, editing: null })
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [fresh, setFresh] = useState<string | null>(null)
  const [justGot, setJustGot] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  // The start animation plays once each time the app is opened.
  const [intro, setIntro] = useState(() => { try { if (sessionStorage.getItem('wishlist-intro-seen')) return false; sessionStorage.setItem('wishlist-intro-seen', '1') } catch { /* private mode */ } return true })
  useEffect(() => { if (!intro && isNative) void SplashScreen.hide().catch(() => undefined) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // The wish board asks before throwing away what was typed.
  const formGuard = useRef<(() => boolean) | null>(null)
  const byId = list.byId

  const flash = (setter: (id: string | null) => void, id: string, ms = 2200) => { setter(id); window.setTimeout(() => setter(null), ms) }
  const scrollToWish = (id: string) => window.setTimeout(() => document.getElementById(`wish-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120)

  const openNewWish = useCallback((prefill?: Partial<WishForm>) => {
    const category = list.activeCategory !== 'Everything' ? list.activeCategory : categories[0]?.name ?? blankForm.category
    setForm({ open: true, editing: null, initial: { ...blankForm, category, ...prefill }, reminder: null })
    setDetailId(null); setSavingsId(null); feel('soft')
  }, [categories, list.activeCategory])
  const openEdit = useCallback((wish: Wish) => {
    setForm({ open: true, editing: wish, initial: formFromWish(wish), reminder: remindersRef.current[wish.id] ?? null })
    setDetailId(null)
  }, [])
  const openWish = useCallback((wish: Wish) => { setDetailId(wish.id); feel('soft') }, [])
  const openSavings = useCallback((wish: Wish) => { setSavingsId(wish.id); feel('soft') }, [])

  // ---------- notifications ----------
  const [permission, setPermission] = useState('prompt')
  const [exactAllowed, setExactAllowed] = useState<boolean | null>(null)
  const refreshPermission = useCallback(async () => {
    setPermission(await permissionState().catch(() => 'unsupported'))
    if (isNative) setExactAllowed(await LocalNotifications.checkExactNotificationSetting().then(result => result.exact_alarm === 'granted').catch(() => null))
  }, [])
  useEffect(() => { void refreshPermission() }, [refreshPermission])
  const enableNotifications = useCallback(async (on: boolean) => {
    if (!on) { update({ notifications: false }); return }
    if (permission === 'denied' && isNative) { await WishBridge.openNotificationSettings(); return }
    const result = await requestPermission().catch(() => 'denied' as const)
    setPermission(result)
    update({ notifications: result === 'granted' })
    if (result === 'granted') { feel('success'); announce('Notifications are on. Gentle ones, promise.', 'joy') }
    else if (result === 'denied') announce('Notifications are blocked. You can allow them in your phone’s settings.', 'warn')
    else announce('This browser can’t show notifications.', 'warn')
  }, [permission, update, announce])

  const syncKey = `${permission}:${currency}`
  const lastSyncKey = useRef('')
  useEffect(() => {
    const force = lastSyncKey.current !== syncKey
    lastSyncKey.current = syncKey
    const timer = window.setTimeout(() => void syncNotifications(wishes, settings, reminders, force), 600)
    return () => window.clearTimeout(timer)
  }, [wishes, settings, reminders, syncKey])

  // ---------- core actions with feedback ----------
  const saving = useRef(false)
  const saveWish = async (next: WishForm, reminder: Reminder | null) => {
    if (saving.current) return
    saving.current = true
    let image = next.image
    try { image = await storePhoto(next.image) } catch { announce('That picture could not be kept. The wish is saved without it.', 'warn'); image = '' } finally { saving.current = false }
    const editing = form.editing ? byId(form.editing.id) ?? form.editing : null
    const wish = wishFromForm({ ...next, image }, editing)
    if (!wish || !list.upsertWish(wish)) return
    const nextReminders = { ...remindersRef.current }
    if (reminder) nextReminders[wish.id] = reminder; else delete nextReminders[wish.id]
    persistReminders(nextReminders)
    setForm(current => ({ ...current, open: false }))
    feel('success')
    if (editing) { announce('Saved.'); return }
    // Show it where it landed: wanted, in its collection, at the top.
    setShowPurchased(false); setQuery('')
    if (list.activeCategory !== 'Everything' && list.activeCategory !== wish.category) setActiveCategory(wish.category)
    flash(setFresh, wish.id, 1800); scrollToWish(wish.id)
    const askNow = !settings.notifications && permission === 'prompt' && !localStorage.getItem(ASKED_KEY)
    if (reminder && !settings.notifications) announce('Turn on notifications so the reminder can reach you.', 'plain', { label: 'Turn on', run: () => void enableNotifications(true) })
    else if (askNow) { localStorage.setItem(ASKED_KEY, '1'); announce('On the list. Want a nudge now and then to put money aside?', 'joy', { label: 'Yes', run: () => void enableNotifications(true) }) }
    else announce('On the list.', 'joy')
  }

  const toggleGot = useCallback((wish: Wish) => {
    const current = byId(wish.id) ?? wish
    list.setPurchased(current.id, !current.purchased)
    if (!current.purchased) {
      feel('celebrate'); flash(setJustGot, current.id, 2400)
      announce(`Stamped: ${current.title}. Enjoy it.`, 'joy', { label: 'Undo', run: () => list.setPurchased(current.id, false) })
    } else { feel('tap'); announce('Moved back to wanted.') }
  }, [byId, list, announce])

  const addSavings = useCallback((wish: Wish, amount: number, fromOutside = false) => {
    const result = list.addSavings(wish.id, amount)
    if (!result) return
    setSavingsId(null)
    const current = byId(wish.id) ?? wish
    const undo = { label: 'Undo', run: () => list.undoDeposit(wish.id, result.deposit) }
    if (result.funded) {
      feel('celebrate')
      announce(`${current.title} is fully saved for. Stamp it when it’s yours.`, 'joy', undo)
      if (fromOutside && isNative) void notifyNow(`${current.title} is fully saved`, `${money(result.after)} put aside. Ready whenever you are.`, { kind: 'granted', wishId: wish.id })
      return
    }
    feel('success')
    const price = current.price
    const crossed = price ? [25, 50, 75].find(mark => result.before / price * 100 < mark && result.after / price * 100 >= mark) : undefined
    announce(crossed ? `${crossed}% of the way to ${current.title}.` : `${money(amount)} put aside for ${current.title}.`, crossed ? 'joy' : 'plain', undo)
  }, [list, byId, announce])

  const removeWish = (wish: Wish) => {
    const restoreWish = list.removeWish(wish)
    const reminder = remindersRef.current[wish.id]
    if (reminder) { const next = { ...remindersRef.current }; delete next[wish.id]; persistReminders(next) }
    setConfirmId(null); setForm(current => ({ ...current, open: false })); setDetailId(null)
    feel('warning')
    announce(`Deleted ${wish.title}.`, 'plain', restoreWish ? { label: 'Undo', run: () => { restoreWish(); if (reminder) persistReminders({ ...remindersRef.current, [wish.id]: reminder }) } } : undefined)
  }

  const shareWish = useCallback(async (wish: Wish) => {
    const text = wish.purchased ? `Got it: ${wish.title}.` : wish.price ? `Saving for ${wish.title}. ${Math.round(progressOf(wish))}% there.` : `On my wishlist: ${wish.title}.`
    const outcome = await shareText(wish.title, wish.note ? `${text}\n“${wish.note}”` : text, wish.url || undefined)
    if (outcome === 'copied') announce('Copied, ready to paste.')
  }, [announce])

  // ---------- widgets + launcher shortcuts ----------
  useEffect(() => {
    if (!isNative) return
    const timer = window.setTimeout(() => {
      const top = spotlightOrder(wishes)
      const payload: WidgetPayload & { currency: string; quick: number } = {
        name: settings.name, totals, updatedAt: Date.now(), currency, quick: quickSave(),
        wishes: top.slice(0, 15).map(wish => ({ id: wish.id, title: wish.title, category: wish.category, color: colors.get(wish.category) ?? '#c9694e', kind: wish.kind, price: wish.price, saved: wish.saved, priority: wish.priority, image: wish.image, note: wish.note })),
      }
      void WishBridge.updateWidgets({ data: JSON.stringify(payload) }).catch(error => console.warn('widgets', error))
      void WishBridge.setShortcuts({ shortcuts: top.slice(0, 2).map(wish => ({ id: wish.id, title: wish.title.slice(0, 24), subtitle: wish.price ? `${Math.round(progressOf(wish))}% saved` : wish.category })) }).catch(() => undefined)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [wishes, colors, settings.name, totals, currency])

  // ---------- keeping the list safe (Android app) ----------
  // Photos added before files were used (or restored from a backup) move out of storage into files.
  useEffect(() => {
    if (!isNative || !wishes.some(wish => wish.image.startsWith('data:'))) return
    let gone = false
    void moveDataPhotos(wishes).then(moved => {
      if (gone) return
      const swaps = Object.fromEntries(Object.entries(moved).map(([id, to]) => [id, { from: wishes.find(wish => wish.id === id)!.image, to }]))
      list.setImages(swaps)
    })
    return () => { gone = true }
  }, [wishes]) // eslint-disable-line react-hooks/exhaustive-deps
  // Once a start, tidy away photo files nothing uses any more.
  const latestWishes = useRef(wishes)
  latestWishes.current = wishes
  useEffect(() => { const timer = window.setTimeout(() => void cleanPhotos(latestWishes.current), 8000); return () => window.clearTimeout(timer) }, [])
  // Every change also goes to the safety copy.
  useEffect(() => {
    const timer = window.setTimeout(() => void writeSnapshot(), 800)
    return () => window.clearTimeout(timer)
  }, [wishes, categories, ledger, reminders, settings])
  useEffect(() => {
    if (sessionStorage.getItem('wishlist-restored')) { sessionStorage.removeItem('wishlist-restored'); announce('Your list was missing, so it was put back from the app’s safety copy.', 'joy') }
  }, [announce])

  // Installed web app badge: wishes that are fully saved but not yet stamped.
  useEffect(() => {
    if (isNative) return
    const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
    void (totals.ready ? nav.setAppBadge?.(totals.ready) : nav.clearAppBadge?.())?.catch?.(() => undefined)
  }, [totals.ready])

  // ---------- the outside world: links, widgets, shortcuts, shares, notification buttons ----------
  const latest = useRef({ byId, addSavings, toggleGot, openNewWish, shareWish, persistReminders, announce, list })
  latest.current = { byId, addSavings, toggleGot, openNewWish, shareWish, persistReminders, announce, list }
  const showWish = (id: string) => {
    const wish = latest.current.byId(id)
    if (!wish) { latest.current.announce('That wish is no longer on your list.'); return null }
    latest.current.list.setShowPurchased(wish.purchased)
    return wish
  }

  const handleIntent = useCallback(async (intent: AppIntent) => {
    const now = latest.current
    closeAll()
    if (intent.type === 'open-wish') { const wish = showWish(intent.id); if (wish) { setDetailId(wish.id); scrollToWish(wish.id) } }
    else if (intent.type === 'savings') { const wish = showWish(intent.id); if (wish) setSavingsId(wish.id) }
    else if (intent.type === 'new') now.openNewWish(intent.share ? shareToForm(intent.share) : undefined)
    else if (intent.type === 'mine') { now.list.setShowPurchased(true); now.list.setActiveCategory('Everything'); document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' }) }
    else if (intent.type === 'search') openSearch()
    else if (intent.type === 'import') {
      try {
        const data = await readTransferPayload(intent.payload)
        const added = now.list.mergeIn(data.wishes, data.categories)
        now.announce(added ? `Brought over ${added} ${added === 1 ? 'wish' : 'wishes'}.` : 'You already have everything in that link.', added ? 'joy' : 'plain')
      } catch { now.announce('That transfer link could not be read.', 'warn') }
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { let cleanup = () => {}; let gone = false; void listenForIntents(intent => void handleIntent(intent)).then(fn => { if (gone) fn(); else cleanup = fn }); return () => { gone = true; cleanup() } }, [handleIntent])

  useEffect(() => onNotificationAction((action: NotificationAction) => {
    const now = latest.current
    const wish = action.wishId ? now.byId(action.wishId) : null
    const amount = parseAmount(action.inputValue ?? '')
    switch (action.actionId) {
      case 'save-quick': if (wish) now.addSavings(wish, quickSave(), true); break
      case 'save-25': if (wish) now.addSavings(wish, 25, true); break // buttons on notifications from version 2.0
      case 'save-custom': if (wish && amount && amount > 0) now.addSavings(wish, amount, true); else if (wish) setSavingsId(wish.id); break
      case 'snooze': {
        const reminder = wish ? remindersRef.current[wish.id] : undefined
        if (wish && reminder) { now.persistReminders({ ...remindersRef.current, [wish.id]: { ...reminder, snoozedUntil: new Date(Date.now() + 86_400_000).toISOString() } }); now.announce(`We’ll remind you about ${wish.title} tomorrow.`) }
        break
      }
      case 'mark-mine': if (wish && !wish.purchased) now.toggleGot(wish); break
      case 'share': if (wish) void now.shareWish(wish); break
      case 'add': now.openNewWish(); break
      case 'open': document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' }); break
      default: if (wish) { now.list.setShowPurchased(wish.purchased); setDetailId(wish.id) }
    }
  }), [])

  // ---------- Android back closes the top-most layer, then search, then the "got" view ----------
  const closeAll = () => { setConfirmId(null); setSavingsId(null); setForm(current => ({ ...current, open: false })); setCollection(current => ({ ...current, open: false })); setDetailId(null); setSettingsOpen(false) }
  const layers = useRef<(() => boolean)[]>([])
  layers.current = [
    () => confirmId ? (setConfirmId(null), true) : false,
    () => savingsId ? (setSavingsId(null), true) : false,
    () => collection.open ? (setCollection(current => ({ ...current, open: false })), true) : false,
    () => form.open ? (formGuard.current?.() !== false && setForm(current => ({ ...current, open: false })), true) : false,
    () => detailId ? (setDetailId(null), true) : false,
    () => settingsOpen ? (setSettingsOpen(false), true) : false,
    () => searchOpen || list.query ? (closeSearch(), true) : false,
    () => list.showPurchased ? (setShowPurchased(false), true) : false,
    () => list.activeCategory !== 'Everything' ? (setActiveCategory('Everything'), true) : false,
  ]
  useEffect(() => {
    if (!isNative) return
    const back = CapApp.addListener('backButton', () => { if (!layers.current.some(close => close())) void CapApp.minimizeApp() })
    const resume = CapApp.addListener('resume', () => void refreshPermission())
    return () => { void back.then(handle => handle.remove()); void resume.then(handle => handle.remove()) }
  }, [refreshPermission])

  // ---------- search ----------
  function openSearch() {
    setSearchOpen(true)
    window.setTimeout(() => { document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); searchRef.current?.focus({ preventScroll: true }) }, 60)
  }
  function closeSearch() { setSearchOpen(false); setQuery('') }

  // ---------- keyboard: "/" to search, "n" for a new wish ----------
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '') || event.metaKey || event.ctrlKey || event.altKey) return
      if (document.querySelector('.sheet')) return
      if (event.key === '/') { event.preventDefault(); openSearch() }
      if (event.key === 'n') { event.preventDefault(); openNewWish() }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [openNewWish])

  // ---------- install (web) ----------
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null)
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches)
  useEffect(() => {
    const onPrompt = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPrompt) }
    const onInstalled = () => { setInstalled(true); setInstallPrompt(null); announce('Installed. Find it on your home screen.', 'joy') }
    window.addEventListener('beforeinstallprompt', onPrompt); window.addEventListener('appinstalled', onInstalled)
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled) }
  }, [announce])

  // ---------- chrome ----------
  const [scrolled, setScrolled] = useState(false)
  const [atTop, setAtTop] = useState(true)
  useEffect(() => {
    let frame = 0
    const on = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { setScrolled(window.scrollY > 8); setAtTop(window.scrollY < 150) }) }
    window.addEventListener('scroll', on, { passive: true })
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(frame) }
  }, [])

  const goWanted = () => { setShowPurchased(false); feel('soft'); document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' }) }
  const goGot = () => { setShowPurchased(true); feel('soft'); document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' }) }
  const goTop = () => { window.scrollTo({ top: 0, behavior: 'smooth' }); feel('soft') }

  const nextUp = useMemo(() => spotlightOrder(wishes).slice(0, 8), [wishes])
  const detailWish = byId(detailId)
  const editingCollectionCount = collection.editing ? wishes.filter(wish => wish.category === collection.editing!.name).length : 0
  const searching = searchOpen || !!list.query

  return <MotionConfig reducedMotion="user">
    <Scene />
    <div className="app">
      <header className={`topbar ${scrolled ? 'scrolled' : ''} ${atTop && !searchOpen && !list.query ? 'at-top' : ''}`}>
        <div className="topbar-inner">
          <a className="wordmark" href="#top" onClick={event => { event.preventDefault(); goTop() }} aria-label="The Wishlist, back to top">
            <LogoMark size={22} /><span className="wordmark-main">wishlist</span>
          </a>
          <button className="icon-btn" onClick={openSearch} aria-label="Search"><Search size={20} /></button>
          <button className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings, notifications and widgets"><Settings2 size={20} />{!settings.notifications && permission !== 'unsupported' && <span className="dot-badge" />}</button>
          <button className="btn btn-sun btn-small desk-only" onClick={() => openNewWish()}><Plus size={16} /> New wish</button>
        </div>
      </header>

      <main id="top" className="page">
        <Masthead name={settings.name} totals={totals} total={wishes.length} compact={searching} />
        {!searching && !list.showPurchased && <Strip wishes={nextUp} colors={colors} numbers={numbers} onOpen={openWish} onSave={openSavings} onNew={() => openNewWish()} />}
        <Catalogue list={list} currency={currency} numbers={numbers} colors={colors} fresh={fresh} justGot={justGot} searchOpen={searchOpen} searchRef={searchRef} onCloseSearch={closeSearch}
          onOpen={openWish} onSave={openSavings} onNew={() => openNewWish()}
          onNewCollection={() => setCollection({ open: true, editing: null })}
          onEditCollection={name => setCollection({ open: true, editing: categories.find(category => category.name === name) ?? null })} />
        <footer className="colophon">
          <div className="colophon-big">Keep wishing<em>,</em><br />keep gathering light<em>.</em></div>
          <div className="colophon-row"><span className="label">Kept on this device · {wishes.length} {wishes.length === 1 ? 'entry' : 'entries'}</span><button className="text-btn" onClick={() => setSettingsOpen(true)}>{isNative ? 'Widgets & reminders' : 'Get the app'}</button></div>
        </footer>
      </main>

      <nav className="dock" aria-label="Main">
        <button className={!list.showPurchased && !searching ? 'on' : ''} onClick={() => { closeSearch(); goWanted() }}><LayoutGrid size={21} /><span>Wanted</span></button>
        <button className={list.showPurchased && !searching ? 'on' : ''} onClick={() => { closeSearch(); goGot() }}><Heart size={21} /><span>Got</span></button>
        <button className="dock-add" onClick={() => openNewWish()} aria-label="New wish"><Plus size={28} /></button>
        <button className={searching ? 'on' : ''} onClick={openSearch}><Search size={21} /><span>Search</span></button>
        <button onClick={() => setSettingsOpen(true)}><Settings2 size={21} /><span>Settings</span></button>
      </nav>

      <WishDetailSheet wish={detailWish} color={detailWish ? colors.get(detailWish.category) : undefined} number={detailWish ? numbers.get(detailWish.id) : undefined}
        reminder={detailWish ? reminders[detailWish.id] ?? null : null} deposits={detailWish ? ledger[detailWish.id] ?? [] : []} justGot={justGot === detailWish?.id}
        onClose={() => setDetailId(null)} onEdit={openEdit} onSave={openSavings} onToggle={toggleGot} onShare={wish => void shareWish(wish)} onDelete={wish => setConfirmId(wish.id)}
        onUndoDeposit={(wish: Wish, deposit: Deposit) => { list.undoDeposit(wish.id, deposit); announce(`Took back ${money(deposit.amount)}.`) }} />
      <WishFormSheet open={form.open} editing={form.editing} initial={form.initial} categories={categories} reminder={form.reminder}
        guard={formGuard} onSubmit={(next, reminder) => void saveWish(next, reminder)} onClose={() => setForm(current => ({ ...current, open: false }))} onDelete={wish => setConfirmId(wish.id)} onNotice={message => announce(message, 'warn')}
        onCreateCollection={name => { const created = list.addCategory(name); if (created) setActiveCategory('Everything'); return created }} />
      <SavingsSheet wish={byId(savingsId)} onClose={() => setSavingsId(null)} onAdd={(wish, amount) => addSavings(wish, amount)} />
      <CollectionSheet open={collection.open} editing={collection.editing} categories={categories} count={editingCollectionCount}
        onClose={() => setCollection(current => ({ ...current, open: false }))}
        onCreate={name => { const created = list.addCategory(name); if (created) { setCollection({ open: false, editing: null }); feel('success'); announce(`${created} is ready for wishes.`, 'joy') } return !!created }}
        onRename={(from, to, color) => { const ok = list.renameCategory(from, to, color); if (ok) { setCollection({ open: false, editing: null }); announce('Collection saved.') } return ok }}
        onRemove={(name, moveTo) => { if (list.removeCategory(name, moveTo)) { setCollection({ open: false, editing: null }); feel('warning'); announce(`Deleted ${name}.`) } }} />
      <ConfirmSheet wish={byId(confirmId)} onClose={() => setConfirmId(null)} onConfirm={removeWish} />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} settings={settings} update={update} permission={permission} native={isNative}
        canInstall={!!installPrompt} installed={installed} exactAllowed={exactAllowed}
        onNotifications={on => void enableNotifications(on)}
        onTest={() => { const top = spotlightOrder(wishes).find(wish => wish.price) ?? spotlightOrder(wishes)[0]; void notifyNow(top ? top.title : 'The Wishlist', top?.price ? `${money(top.saved)} of ${money(top.price)} put aside. This is how reminders look.` : 'This is how reminders look.', { kind: 'reminder', wishId: top?.id }).then(() => announce('Sent. Check your notifications.')).catch(() => announce('Could not send a test notification.', 'warn')) }}
        onExactAlarms={() => void openExactAlarmSettings()} onSystemSettings={() => void WishBridge.openNotificationSettings()}
        onPinWidget={async (kind: WidgetKind) => { const { supported } = await WishBridge.requestPinWidget({ kind }).catch(() => ({ supported: false })); if (!supported) announce('Long-press your home screen, tap Widgets and find The Wishlist.') }}
        onInstall={async () => { if (!installPrompt) return; await installPrompt.prompt(); setInstallPrompt(null) }}
        onExport={() => void exportBackup(wishes, categories, ledger, reminders).then(() => announce('Backup ready.')).catch(() => announce('The backup could not be saved.', 'warn'))}
        onImport={async file => {
          try {
            const backup = parseBackup(await file.text())
            list.replaceAll(backup.wishes, backup.categories, backup.ledger ?? {})
            if (backup.reminders) persistReminders(backup.reminders)
            setSettingsOpen(false); feel('success'); announce(`Restored ${backup.wishes.length} ${backup.wishes.length === 1 ? 'wish' : 'wishes'}.`, 'joy')
          } catch (error) { announce(error instanceof Error ? error.message : 'Could not read that file.', 'warn') }
        }}
        onTransfer={async () => {
          const link = await makeTransferLink(isNative ? SITE_URL : location.href, wishes, categories)
          if (isNative) { await shareText('My wishlist', 'Open my wishlist on the web', link); return }
          try { await navigator.clipboard.writeText(link); announce('Link copied. Open it on the other device.', 'joy') } catch { void shareText('My wishlist', 'Open my wishlist', link) }
        }} />
      {intro && <Intro onDone={() => setIntro(false)} />}
      <AnimatePresence>{!settings.onboarded && <Welcome key="welcome" open onDone={(name, chosen) => { update({ onboarded: true, name: name.trim(), currency: chosen }); feel('success') }} />}</AnimatePresence>
      <Toasts toasts={toasts} dismiss={dismissToast} />
    </div>
  </MotionConfig>
}

