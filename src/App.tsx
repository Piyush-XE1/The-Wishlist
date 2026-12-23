import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AnimatePresence, LayoutGroup, MotionConfig, motion, useScroll, useSpring } from 'motion/react'
import { Bell, Heart, Home, Plus, Search, Settings2, Sparkles, X } from 'lucide-react'
import { App as CapApp } from '@capacitor/app'
import { blankForm, formFromWish, money, progressOf, spotlightOrder, wishFromForm } from './core/model'
import type { Wish, WishForm } from './core/model'
import { useWishlist } from './core/useWishlist'
import { loadReminders, loadSettings, saveReminders, saveSettings } from './core/settings'
import type { Reminder, Settings } from './core/settings'
import { WishBridge, isNative } from './native/bridge'
import type { WidgetKind, WidgetPayload } from './native/bridge'
import { feel, setHapticsEnabled, shareText } from './native/feedback'
import { listenForIntents, SITE_URL, shareToForm } from './native/links'
import type { AppIntent } from './native/links'
import { notifyNow, onNotificationAction, openExactAlarmSettings, permissionState, requestPermission, syncNotifications } from './native/notifications'
import type { NotificationAction } from './native/notifications'
import { exportBackup, makeTransferLink, parseBackup, readTransferPayload } from './native/backup'
import { Sky } from './ui/Sky'
import { Hero } from './ui/Hero'
import { Collections, Overview, Ribbon, Shelf } from './ui/Shelf'
import { CollectionSheet, ConfirmSheet, SavingsSheet, WishDetailSheet, WishFormSheet } from './ui/Sheets'
import { ConnectSheet, Onboarding } from './ui/Connect'
import { Toasts } from './ui/Sheet'
import type { Toast } from './ui/Sheet'
import { burstFrom, celebrate, grandCelebration } from './ui/celebrate'
import { Magnetic, spring } from './ui/fx'

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

export default function App() {
  // ---------- toasts ----------
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismissToast = useCallback((id: number) => setToasts(list => list.filter(toast => toast.id !== id)), [])
  const announce = useCallback((message: string, tone: Toast['tone'] = 'plain', action?: Toast['action']) => {
    const id = Date.now() + Math.random()
    setToasts(list => [...list.slice(-2), { id, message, tone, action }])
    window.setTimeout(() => dismissToast(id), action ? 5200 : 3000)
  }, [dismissToast])

  // ---------- core state ----------
  const list = useWishlist(useCallback((message: string) => announce(message, 'warn'), [announce]))
  const { wishes, categories, query, setQuery, showPurchased, setShowPurchased, setActiveCategory, totals } = list
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [reminders, setReminders] = useState<Record<string, Reminder & { snoozedUntil?: string }>>(loadReminders)
  const update = useCallback((patch: Partial<Settings>) => setSettings(current => { const next = { ...current, ...patch }; saveSettings(next); return next }), [])
  const persistReminders = useCallback((next: Record<string, Reminder>) => { setReminders(next); saveReminders(next) }, [])

  // ---------- theme ----------
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => { const media = window.matchMedia('(prefers-color-scheme: dark)'); const on = () => setSystemDark(media.matches); media.addEventListener('change', on); return () => media.removeEventListener('change', on) }, [])
  const theme = settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#07060f' : '#fbf6ef')
    if (isNative) void import('@capacitor/status-bar').then(({ StatusBar, Style }) => StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light }).catch(() => undefined))
  }, [theme])
  useEffect(() => setHapticsEnabled(settings.haptics), [settings.haptics])

  // ---------- sheets ----------
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Wish | null>(null)
  const [form, setForm] = useState<WishForm>(blankForm)
  const [formReminder, setFormReminder] = useState<Reminder | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [savingsId, setSavingsId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [collectionOpen, setCollectionOpen] = useState(false)
  const [connectOpen, setConnectOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [highlight, setHighlight] = useState<string | null>(null)
  const [streak, setStreak] = useState(0)
  const searchInput = useRef<HTMLInputElement>(null)
  const byId = useCallback((id: string | null) => wishes.find(wish => wish.id === id) ?? null, [wishes])

  const openNewWish = useCallback((prefill?: Partial<WishForm>) => {
    setEditing(null); setFormReminder(null)
    setForm({ ...blankForm, category: categories[0]?.name ?? 'For the home', ...prefill })
    setDetailId(null); setFormOpen(true); feel('soft')
  }, [categories])
  const openEdit = useCallback((wish: Wish) => {
    setEditing(wish); setForm(formFromWish(wish)); setFormReminder(reminders[wish.id] ?? null)
    setDetailId(null); setFormOpen(true)
  }, [reminders])
  const openWish = useCallback((wish: Wish) => { setDetailId(wish.id); feel('soft') }, [])

  const saveWish = (event: FormEvent) => {
    event.preventDefault()
    const wish = wishFromForm(form, editing)
    if (!wish) return
    list.upsertWish(wish, !!editing)
    const nextReminders = { ...reminders }
    if (formReminder) nextReminders[wish.id] = formReminder; else delete nextReminders[wish.id]
    persistReminders(nextReminders)
    setFormOpen(false); setEditing(null)
    feel('success')
    if (!editing) { setStreak(value => value + 1); setHighlight(wish.id); window.setTimeout(() => setHighlight(null), 2600) }
    announce(editing ? 'Wish updated.' : 'Tucked away for later.', 'joy')
    if (formReminder && !settings.notifications) announce('Turn on notifications to get this reminder.', 'plain', { label: 'Turn on', run: () => void enableNotifications(true) })
  }
  const toggleMine = useCallback((wish: Wish, from?: Element) => {
    list.togglePurchased(wish)
    if (!wish.purchased) {
      feel('celebrate'); if (from) burstFrom(from, 60); window.setTimeout(grandCelebration, 250)
      announce('One for the memory box. Wish granted ✦', 'joy', { label: 'Undo', run: () => list.togglePurchased({ ...wish, purchased: true }) })
    } else { feel('tap'); announce('Back on the list.') }
    setDetailId(null)
  }, [list, announce])
  const addSavings = useCallback((wish: Wish, amount: number, from?: Element) => {
    const result = list.addSavings(wish, amount)
    if (!result) return
    setSavingsId(null)
    if (result.funded) { feel('celebrate'); grandCelebration(); announce(`${wish.title} is fully saved for! ✦`, 'joy', { label: 'It’s mine', run: () => toggleMine({ ...wish, saved: result.after }) }) }
    else {
      feel('success'); if (from) burstFrom(from, 24)
      const price = wish.price
      const crossed = price ? [25, 50, 75].find(mark => result.before / price * 100 < mark && result.after / price * 100 >= mark) : undefined
      announce(crossed ? `${crossed}% of the way to ${wish.title}!` : `Added ${money(amount)} to ${wish.title}.`, crossed ? 'joy' : 'plain')
      if (crossed) celebrate({ amount: 50 })
    }
  }, [list, announce, toggleMine])
  const removeWish = (wish: Wish) => {
    list.removeWish(wish)
    const next = { ...reminders }; delete next[wish.id]; persistReminders(next)
    setConfirmId(null); setFormOpen(false); setDetailId(null)
    feel('warning'); announce('Wish removed.')
  }
  const shareWish = async (wish: Wish) => {
    const text = wish.price ? `I’m saving for ${wish.title} — ${Math.round(progressOf(wish))}% there! ✦` : `On my wishlist: ${wish.title} ✦`
    const outcome = await shareText(wish.title, wish.note ? `${text}\n“${wish.note}”` : text, wish.url || undefined)
    if (outcome === 'copied') announce('Copied to your clipboard.')
  }

  // ---------- notifications ----------
  const [permission, setPermission] = useState('prompt')
  useEffect(() => { void permissionState().then(setPermission) }, [])
  const enableNotifications = useCallback(async (on: boolean) => {
    if (!on) { update({ notifications: false }); return }
    if (permission === 'denied' && isNative) { await WishBridge.openNotificationSettings(); return }
    const result = await requestPermission()
    setPermission(result)
    update({ notifications: result === 'granted' })
    if (result === 'granted') { feel('success'); announce('Notifications are on. We’ll keep it gentle.', 'joy') }
    else if (result === 'denied') announce('Notifications are blocked. You can allow them in system settings.', 'warn')
  }, [permission, update, announce])

  useEffect(() => {
    const timer = window.setTimeout(() => void syncNotifications(wishes, settings, reminders), 700)
    return () => window.clearTimeout(timer)
  }, [wishes, settings, reminders, permission])

  // ---------- widgets + launcher shortcuts ----------
  useEffect(() => {
    if (!isNative) return
    const timer = window.setTimeout(() => {
      const colors = new Map(categories.map(category => [category.name, category.color]))
      const top = spotlightOrder(wishes)
      const payload: WidgetPayload = {
        name: settings.name, totals, updatedAt: Date.now(),
        wishes: top.slice(0, 12).map(wish => ({ id: wish.id, title: wish.title, category: wish.category, color: colors.get(wish.category) ?? '#c9694e', kind: wish.kind, price: wish.price, saved: wish.saved, priority: wish.priority, image: wish.image, note: wish.note })),
      }
      void WishBridge.updateWidgets({ data: JSON.stringify(payload) }).catch(error => console.warn('widgets', error))
      void WishBridge.setShortcuts({ shortcuts: top.slice(0, 2).map(wish => ({ id: wish.id, title: wish.title.slice(0, 24), subtitle: wish.price ? `${Math.round(progressOf(wish))}% saved` : wish.category })) }).catch(() => undefined)
    }, 500)
    return () => window.clearTimeout(timer)
  }, [wishes, categories, settings.name, totals])

  // App badge on installed web apps: wishes that are fully saved but not yet marked as yours.
  useEffect(() => {
    const ready = wishes.filter(wish => !wish.purchased && wish.price !== null && wish.saved >= wish.price).length
    const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
    if (!isNative) void (ready ? nav.setAppBadge?.(ready) : nav.clearAppBadge?.())?.catch?.(() => undefined)
  }, [wishes])

  // ---------- the outside world: deep links, widgets, shortcuts, shares, notification actions ----------
  const latest = useRef({ wishes, byId, addSavings, toggleMine, openNewWish, shareWish, reminders, persistReminders, announce, list })
  latest.current = { wishes, byId, addSavings, toggleMine, openNewWish, shareWish, reminders, persistReminders, announce, list }

  const handleIntent = useCallback(async (intent: AppIntent) => {
    const now = latest.current
    const wish = 'id' in intent ? now.byId(intent.id) : null
    if (intent.type === 'open-wish') { if (wish) { setDetailId(wish.id); document.getElementById(`wish-${wish.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }) } }
    else if (intent.type === 'savings') { if (wish) setSavingsId(wish.id) }
    else if (intent.type === 'new') now.openNewWish(intent.share ? shareToForm(intent.share) : undefined)
    else if (intent.type === 'mine') { now.list.setShowPurchased(true); now.list.setActiveCategory('Everything') }
    else if (intent.type === 'search') { setSearchOpen(true); window.setTimeout(() => searchInput.current?.focus(), 80) }
    else if (intent.type === 'import') {
      try {
        const data = await readTransferPayload(intent.payload)
        const fresh = data.wishes.filter(item => !now.byId(item.id))
        if (!fresh.length) { now.announce('You already have everything in that link.'); return }
        now.list.replaceAll([...fresh, ...now.wishes], [...now.list.categories, ...data.categories.filter(category => !now.list.categories.some(mine => mine.name === category.name))])
        celebrate(); now.announce(`Brought over ${fresh.length} ${fresh.length === 1 ? 'wish' : 'wishes'}.`, 'joy')
      } catch { now.announce('That transfer link could not be read.', 'warn') }
    }
  }, [])
  useEffect(() => { let cleanup = () => {}; void listenForIntents(intent => void handleIntent(intent)).then(fn => { cleanup = fn }); return () => cleanup() }, [handleIntent])

  useEffect(() => onNotificationAction((action: NotificationAction) => {
    const now = latest.current
    const wish = action.wishId ? now.byId(action.wishId) : null
    const amount = Number((action.inputValue ?? '').replace(/[^0-9.]/g, ''))
    switch (action.actionId) {
      case 'save-25': if (wish) now.addSavings(wish, 25); break
      case 'save-custom': if (wish && amount > 0) now.addSavings(wish, amount); else if (wish) setSavingsId(wish.id); break
      case 'snooze': if (wish && now.reminders[wish.id]) {
        now.persistReminders({ ...now.reminders, [wish.id]: { ...now.reminders[wish.id], snoozedUntil: new Date(Date.now() + 86_400_000).toISOString() } as Reminder })
        now.announce(`We’ll remind you about ${wish.title} tomorrow.`)
      } break
      case 'mark-mine': if (wish && !wish.purchased) now.toggleMine(wish); break
      case 'share': if (wish) void now.shareWish(wish); break
      case 'add': now.openNewWish(); break
      case 'open': document.getElementById('shelf')?.scrollIntoView({ behavior: 'smooth' }); break
      default: if (wish) setDetailId(wish.id); else document.getElementById('shelf')?.scrollIntoView({ behavior: 'smooth' })
    }
  }), [])

  // ---------- Android back button closes the top-most layer ----------
  const layers = useRef<(() => boolean)[]>([])
  layers.current = [
    () => confirmId ? (setConfirmId(null), true) : false,
    () => savingsId ? (setSavingsId(null), true) : false,
    () => formOpen ? (setFormOpen(false), true) : false,
    () => collectionOpen ? (setCollectionOpen(false), true) : false,
    () => detailId ? (setDetailId(null), true) : false,
    () => connectOpen ? (setConnectOpen(false), true) : false,
    () => searchOpen || query ? (setSearchOpen(false), setQuery(''), true) : false,
    () => showPurchased ? (setShowPurchased(false), true) : false,
  ]
  useEffect(() => {
    if (!isNative) return
    const handle = CapApp.addListener('backButton', () => { if (!layers.current.some(close => close())) void CapApp.minimizeApp() })
    const resume = CapApp.addListener('resume', () => void permissionState().then(setPermission))
    return () => { void handle.then(h => h.remove()); void resume.then(h => h.remove()) }
  }, [])

  // ---------- keyboard: "/" to search, "n" for a new wish ----------
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const editingText = target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '')
      if (editingText || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === '/') { event.preventDefault(); setSearchOpen(true); window.setTimeout(() => searchInput.current?.focus(), 30) }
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
    const onInstalled = () => { setInstalled(true); setInstallPrompt(null); announce('Installed. Find The Wishlist on your home screen.', 'joy') }
    window.addEventListener('beforeinstallprompt', onPrompt); window.addEventListener('appinstalled', onInstalled)
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled) }
  }, [announce])

  // ---------- scroll chrome ----------
  const { scrollYProgress, scrollY } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24 })
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => scrollY.on('change', value => setScrolled(value > 40)), [scrollY])
  const spotlight = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return
    const move = (event: PointerEvent) => { spotlight.current?.style.setProperty('--x', `${event.clientX}px`); spotlight.current?.style.setProperty('--y', `${event.clientY}px`) }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  const goWishes = () => { setShowPurchased(false); setActiveCategory('Everything'); window.scrollTo({ top: 0, behavior: 'smooth' }); feel('soft') }
  const goMine = () => { setShowPurchased(true); setActiveCategory('Everything'); document.getElementById('shelf')?.scrollIntoView({ behavior: 'smooth' }); feel('soft') }
  const heroWishes = useMemo(() => spotlightOrder(wishes).concat(wishes.filter(wish => wish.purchased)), [wishes])
  const detailWish = byId(detailId)

  return <MotionConfig reducedMotion="user">
    <div className="app">
      <Sky theme={theme} />
      <div ref={spotlight} className="spotlight" aria-hidden="true" />
      <motion.div className="scroll-progress" style={{ scaleX: progress }} aria-hidden="true" />

      <header className={`header ${scrolled ? 'header-scrolled' : ''}`}>
        <a className="brand" href="#top" onClick={event => { event.preventDefault(); goWishes() }} aria-label="The Wishlist home">
          <span className="brand-mark"><Sparkles size={18} /></span><span className="brand-word">wishlist<span>.</span></span>
        </a>
        <LayoutGroup id="tabs">
          <nav className="tabs" aria-label="Wish book sections">
            {[{ key: 'wishes', label: 'My wishes', count: totals.open, on: !showPurchased, go: goWishes }, { key: 'mine', label: 'Already mine', count: totals.granted, on: showPurchased, go: goMine }].map(tab =>
              <button key={tab.key} className={`tab ${tab.on ? 'tab-on' : ''}`} onClick={tab.go}>{tab.on && <motion.span layoutId="tab-pill" className="tab-pill" transition={spring} />}<span>{tab.label}</span><b>{tab.count}</b></button>)}
          </nav>
        </LayoutGroup>
        <label className={`search ${searchOpen || query ? 'search-open' : ''}`}>
          <Search size={18} /><input ref={searchInput} aria-label="Search wishes" placeholder="Search your list" value={query} onChange={event => setQuery(event.target.value)} onFocus={() => setSearchOpen(true)} onBlur={() => !query && setSearchOpen(false)} />
          {query ? <button className="search-clear" onClick={() => setQuery('')} aria-label="Clear search"><X size={15} /></button> : <kbd>/</kbd>}
        </label>
        <button className="icon-button header-connect" onClick={() => setConnectOpen(true)} aria-label="Notifications, widgets and settings">
          <Bell size={19} />{!settings.notifications && <span className="ping" />}
        </button>
        <Magnetic className="header-new"><button className="button-glow button-small" onClick={() => openNewWish()}><Plus size={18} /> New wish</button></Magnetic>
      </header>

      <main id="top" className="page">
        <Hero name={settings.name} showPurchased={showPurchased} wishes={heroWishes} onNew={() => openNewWish()} onWish={openWish} grantedCount={totals.granted} onShowMine={goMine} />
        <Overview totals={totals} />
        <Ribbon wishes={spotlightOrder(wishes)} />
        <Collections list={list} onNewCollection={() => setCollectionOpen(true)} />
        <Shelf list={list} reminders={reminders} highlight={highlight} onNew={() => openNewWish()} onOpen={openWish} onToggle={toggleMine} onSave={wish => setSavingsId(wish.id)} />
        <footer className="footer">
          <div className="footer-big">Make a <em className="accent-text">wish.</em></div>
          <div className="footer-row">
            <span>Keep a little room for what comes next. <Heart size={14} fill="currentColor" /></span>
            <button className="text-link" onClick={() => setConnectOpen(true)}>{isNative ? 'Widgets & reminders' : 'Get the app'}</button>
          </div>
        </footer>
      </main>

      <nav className="dock" aria-label="Quick actions">
        <button className={!showPurchased ? 'on' : ''} onClick={goWishes}><Home size={20} /><span>Wishes</span></button>
        <button className={showPurchased ? 'on' : ''} onClick={goMine}><Heart size={20} /><span>Mine</span></button>
        <button className="dock-add" onClick={() => openNewWish()} aria-label="New wish"><Plus size={26} /></button>
        <button onClick={() => { setSearchOpen(true); window.scrollTo({ top: 0, behavior: 'smooth' }); window.setTimeout(() => searchInput.current?.focus(), 300) }}><Search size={20} /><span>Search</span></button>
        <button onClick={() => setConnectOpen(true)}><Settings2 size={20} /><span>You</span></button>
      </nav>

      <AnimatePresence>{streak > 0 && <motion.span key={streak} className="wish-streak" aria-hidden="true" initial={{ x: '-20vw', y: '10vh', opacity: 0 }} animate={{ x: '120vw', y: '-30vh', opacity: [0, 1, 1, 0] }} transition={{ duration: 1.4, ease: 'easeIn' }} onAnimationComplete={() => setStreak(0)}>✦</motion.span>}</AnimatePresence>

      <WishDetailSheet wish={detailWish} category={categories.find(category => category.name === detailWish?.category)} reminder={detailWish ? reminders[detailWish.id] ?? null : null}
        onClose={() => setDetailId(null)} onEdit={openEdit} onSave={wish => setSavingsId(wish.id)} onToggle={toggleMine} onShare={wish => void shareWish(wish)} onRemove={wish => setConfirmId(wish.id)} />
      <WishFormSheet open={formOpen} editing={editing} form={form} setForm={setForm} categories={categories} reminder={formReminder} setReminder={setFormReminder}
        onSubmit={saveWish} onClose={() => setFormOpen(false)} onRemove={wish => setConfirmId(wish.id)} onNotice={message => announce(message, 'warn')} />
      <SavingsSheet wish={byId(savingsId)} onClose={() => setSavingsId(null)} onAdd={addSavings} />
      <CollectionSheet open={collectionOpen} onClose={() => setCollectionOpen(false)} onCreate={name => { const created = list.addCategory(name); if (created) { setCollectionOpen(false); feel('success'); announce(`“${created}” is ready for wishes.`, 'joy') } return !!created }} />
      <ConfirmSheet wish={byId(confirmId)} onClose={() => setConfirmId(null)} onConfirm={removeWish} />
      <ConnectSheet open={connectOpen} onClose={() => setConnectOpen(false)} settings={settings} update={update} permission={permission} native={isNative}
        canInstall={!!installPrompt} installed={installed}
        onNotifications={on => void enableNotifications(on)}
        onTest={() => { const top = spotlightOrder(wishes)[0]; void notifyNow(top ? `✦ ${top.title}` : 'The Wishlist', top?.price ? `${money(top.saved)} of ${money(top.price)} saved. This is how your reminders will look.` : 'This is how your reminders will look.', { kind: 'reminder', wishId: top?.id }) }}
        onExactAlarms={() => void openExactAlarmSettings()} onSystemSettings={() => void WishBridge.openNotificationSettings()}
        onPinWidget={async (kind: WidgetKind) => { const { supported } = await WishBridge.requestPinWidget({ kind }); if (!supported) announce('Long-press your home screen, tap Widgets, and find The Wishlist.') }}
        onInstall={async () => { if (!installPrompt) return; await installPrompt.prompt(); setInstallPrompt(null) }}
        onExport={() => void exportBackup(wishes, categories).then(() => announce('Backup ready.'))}
        onImport={async file => { try { const backup = parseBackup(await file.text()); list.replaceAll(backup.wishes, backup.categories); celebrate(); announce(`Restored ${backup.wishes.length} wishes.`, 'joy') } catch (error) { announce(error instanceof Error ? error.message : 'Could not read that file.', 'warn') } }}
        onTransfer={async () => {
          const link = await makeTransferLink(isNative ? SITE_URL : location.href, wishes, categories)
          if (isNative) { await shareText('My wishlist', 'Open my wishlist on the web', link); return }
          try { await navigator.clipboard.writeText(link); announce('Transfer link copied. Open it on another device.', 'joy') } catch { void shareText('My wishlist', 'Open my wishlist', link) }
        }} />
      <Onboarding open={!settings.onboarded} native={isNative} onDone={(name, notify) => { update({ onboarded: true, name: name.trim() }); celebrate({ amount: 70 }); if (notify) void enableNotifications(true) }} />
      <Toasts toasts={toasts} dismiss={dismissToast} />
    </div>
  </MotionConfig>
}
