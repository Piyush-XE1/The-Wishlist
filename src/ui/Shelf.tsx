import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { useCallback } from 'react'
import { ArrowDownWideNarrow, ArrowUpRight, Bell, Bookmark, Check, ChevronDown, Plus, Undo2 } from 'lucide-react'
import type { Category, Wish } from '../core/model'
import { FALLBACK_IMAGE, SORTS, money, progressOf } from '../core/model'
import type { Wishlist } from '../core/useWishlist'
import { CountUp, Reveal, Ring, ease, spring, useTilt } from './fx'

export function Overview({ totals }: { totals: Wishlist['totals'] }) {
  const formatMoney = useCallback((n: number) => money(n), [])
  const formatCount = useCallback((n: number) => Math.round(n).toString().padStart(2, '0'), [])
  return <section className="overview" aria-label="Wishlist summary">
    <Reveal className="stat-card stat-count"><span className="stat-label">On your list</span><strong><CountUp value={totals.open} format={formatCount} /></strong><span className="stat-foot">wishes waiting</span></Reveal>
    <Reveal className="stat-card stat-saved" delay={0.08}><span className="stat-label">Saved so far</span><strong><CountUp value={totals.saved} format={formatMoney} /></strong><span className="stat-foot">{totals.goal ? <>toward {money(totals.goal)}</> : 'no need to price every wish'}</span></Reveal>
    <Reveal className="stat-card stat-ring" delay={0.16}>
      <Ring id="overview" percent={totals.percent} size={112} stroke={9}><b>{Math.round(totals.percent)}%</b><small>there</small></Ring>
      <div><span className="stat-label">Savings progress</span><p>{totals.percent >= 100 ? 'Everything is funded. Treat yourself.' : totals.percent > 50 ? 'More than halfway. Keep going.' : 'Every little bit counts.'}</p></div>
    </Reveal>
    <Reveal className="stat-card stat-granted" delay={0.24}><span className="stat-label">Came true</span><strong><CountUp value={totals.granted} format={formatCount} /></strong><span className="stat-foot">in the memory box</span></Reveal>
  </section>
}

export function Ribbon({ wishes }: { wishes: Wish[] }) {
  const words = wishes.length ? wishes.map(wish => wish.title) : ['Make a wish', 'Keep looking forward', 'Good things take time']
  const row = [...words, ...words, ...words].slice(0, Math.max(12, words.length * 2))
  return <div className="ribbon" aria-hidden="true">
    <div className="ribbon-track">{[0, 1].map(copy => <div className="ribbon-set" key={copy}>{row.map((word, index) => <span key={index}>{word}<i>✦</i></span>)}</div>)}</div>
  </div>
}

type CollectionsProps = { list: Wishlist; onNewCollection: () => void }
export function Collections({ list, onNewCollection }: CollectionsProps) {
  const { categories, wishes, activeCategory, showPurchased, setActiveCategory, setShowPurchased } = list
  const chips = [{ name: 'Everything', color: '' }, ...categories]
  return <section className="collections" aria-label="Filter by collection">
    <span className="kicker">Collections</span>
    <LayoutGroup id="collections">
      <div className="chip-row">
        {chips.map(category => {
          const active = activeCategory === category.name && !showPurchased
          const count = wishes.filter(wish => !wish.purchased && (category.name === 'Everything' || wish.category === category.name)).length
          return <button key={category.name} className={`chip ${active ? 'chip-active' : ''}`} onClick={() => { setActiveCategory(category.name); setShowPurchased(false) }}>
            {active && <motion.span layoutId="chip-pill" className="chip-pill" transition={spring} />}
            {category.color && <i style={{ background: category.color }} />}<span className="chip-name">{category.name}</span><span className="chip-count">{count}</span>
          </button>
        })}
        <button className="chip chip-new" onClick={onNewCollection}><Plus size={16} /> New collection</button>
      </div>
    </LayoutGroup>
  </section>
}

type CardProps = { wish: Wish; categories: Category[]; index: number; reminded: boolean; highlighted: boolean; onOpen: (wish: Wish) => void; onToggle: (wish: Wish, from: Element) => void; onSave: (wish: Wish) => void }

export function WishCard({ wish, categories, index, reminded, highlighted, onOpen, onToggle, onSave }: CardProps) {
  const tilt = useTilt<HTMLElement>(9)
  const color = categories.find(category => category.name === wish.category)?.color ?? '#c9694e'
  const percent = progressOf(wish)
  const funded = wish.price !== null && wish.saved >= wish.price
  return <motion.article layout id={`wish-${wish.id}`} ref={tilt.ref} onPointerMove={tilt.onPointerMove} onPointerLeave={tilt.onPointerLeave}
    className={`wish-card ${index === 0 ? 'wish-card-feature' : ''} ${highlighted ? 'wish-card-highlight' : ''} ${wish.purchased ? 'wish-card-granted' : ''}`}
    style={{ ['--accent' as string]: color }}
    initial={{ opacity: 0, y: 40, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.85, filter: 'blur(8px)', transition: { duration: 0.35 } }}
    transition={{ ...spring, delay: Math.min(index, 8) * 0.05 }}>
    <div className="card-inner">
      <button className="card-visual" onClick={() => onOpen(wish)} aria-label={`Open ${wish.title}`}>
        <img src={wish.image || FALLBACK_IMAGE} alt="" loading="lazy" onError={event => { event.currentTarget.src = FALLBACK_IMAGE }} />
        <span className="card-shade" />
        <span className="card-kind">{wish.kind}</span>
        {wish.priority === 'High' && !wish.purchased && <span className="card-fave">✦ A favourite</span>}
        {reminded && <span className="card-bell" title="Reminder set"><Bell size={14} /></span>}
        {wish.purchased && <span className="card-granted-stamp">Wish granted</span>}
      </button>
      <div className="card-body">
        <div className="card-meta"><i style={{ background: color }} />{wish.category}<span>{wish.date}</span></div>
        <button className="card-title" onClick={() => onOpen(wish)}><h3>{wish.title}</h3></button>
        {wish.note && <p className="card-note">{wish.note}</p>}
        {wish.price !== null ? <div className="fund">
          <div className="fund-head"><span>{funded ? <><Check size={14} /> Ready when you are</> : 'Saving toward it'}</span><strong>{money(wish.saved)} <small>of {money(wish.price)}</small></strong></div>
          <div className="fund-track"><motion.span initial={{ width: 0 }} whileInView={{ width: `${percent}%` }} viewport={{ once: true }} animate={{ width: `${percent}%` }} transition={{ duration: 1.2, ease }} /></div>
          <div className="fund-foot"><span>{funded ? 'All yours, if you want it.' : `${Math.round(percent)}% there`}</span>{!wish.purchased && <button onClick={() => onSave(wish)}>+ Add savings</button>}</div>
        </div> : <div className="thought"><span><Bookmark size={14} /> A wish without a price tag</span><button onClick={() => onOpen(wish)}>Add a goal</button></div>}
        <div className="card-actions">
          {wish.url && <a href={wish.url} target="_blank" rel="noreferrer">See the link <ArrowUpRight size={15} /></a>}
          <button className={wish.purchased ? 'card-undo' : 'card-mine'} onClick={event => onToggle(wish, event.currentTarget)}>{wish.purchased ? <><Undo2 size={15} /> Back on my list</> : <><Check size={15} /> It’s mine</>}</button>
        </div>
      </div>
      <span className="card-glare" />
    </div>
  </motion.article>
}

type ShelfProps = { list: Wishlist; reminders: Record<string, unknown>; highlight: string | null; onNew: () => void; onOpen: (wish: Wish) => void; onToggle: (wish: Wish, from: Element) => void; onSave: (wish: Wish) => void }

export function Shelf({ list, reminders, highlight, onNew, onOpen, onToggle, onSave }: ShelfProps) {
  const { filtered, showPurchased, query, activeCategory, sort, setSort, setQuery } = list
  const kicker = showPurchased ? 'Saved for the memory box' : query ? 'Looking through your list' : activeCategory === 'Everything' ? 'A few things on your mind' : activeCategory
  const heading = showPurchased ? 'Already yours.' : query ? 'Found it.' : activeCategory === 'Everything' ? 'What I’m wishing for' : activeCategory
  return <section className="shelf" id="shelf">
    <div className="shelf-head">
      <div>
        <AnimatePresence mode="wait">
          <motion.div key={heading} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease }}>
            <span className="kicker">{kicker}</span>
            <h2 className="shelf-title">{heading}</h2>
            <p className="shelf-sub">{showPurchased ? 'Little things worth remembering.' : 'Keep looking forward.'}</p>
          </motion.div>
        </AnimatePresence>
      </div>
      <button className="button-soft" onClick={onNew}><Plus size={18} /> Add a wish</button>
    </div>
    <div className="shelf-tools">
      <span><b>{filtered.length}</b> {filtered.length === 1 ? 'wish' : 'wishes'}</span>
      <label className="sort"><ArrowDownWideNarrow size={16} /><select value={sort} onChange={event => setSort(event.target.value)} aria-label="Sort wishes">{SORTS.map(option => <option key={option}>{option}</option>)}</select><ChevronDown size={14} /></label>
    </div>
    {filtered.length ? <motion.div layout className="wish-grid">
      <AnimatePresence mode="popLayout">
        {filtered.map((wish, index) => <WishCard key={wish.id} wish={wish} index={index} categories={list.categories} reminded={wish.id in reminders} highlighted={highlight === wish.id} onOpen={onOpen} onToggle={onToggle} onSave={onSave} />)}
      </AnimatePresence>
    </motion.div> : <Empty query={query} onClear={() => setQuery('')} onNew={onNew} mine={showPurchased} />}
  </section>
}

function Empty({ query, onClear, onNew, mine }: { query: string; onClear: () => void; onNew: () => void; mine: boolean }) {
  return <motion.div className="empty" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, ease }}>
    <svg className="constellation" viewBox="0 0 240 120" aria-hidden="true">
      <motion.path d="M20 90 L70 40 L120 70 L170 20 L220 60" fill="none" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.2, ease }} />
      {[[20, 90], [70, 40], [120, 70], [170, 20], [220, 60]].map(([cx, cy], i) => <motion.circle key={i} cx={cx} cy={cy} r="4" initial={{ scale: 0 }} animate={{ scale: [0, 1.6, 1] }} transition={{ delay: 0.3 + i * 0.4, duration: 0.6 }} />)}
    </svg>
    <h3>{mine ? 'Nothing here yet — but soon.' : 'This page is still waiting.'}</h3>
    <p>{query ? 'Nothing turned up. Try a different search.' : mine ? 'When a wish comes true, tap “It’s mine” and it lands here.' : 'There’s space for something you’ve been thinking about.'}</p>
    {!mine && <button className="button-glow" onClick={query ? onClear : onNew}>{query ? 'Clear search' : 'Put a wish on the list'} <ArrowUpRight size={16} /></button>}
  </motion.div>
}
