import { memo, useEffect, useRef } from 'react'
import type { CSSProperties, RefObject } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { ChevronDown, Pencil, Plus, Search, X } from 'lucide-react'
import { SORTS, isFunded, money, progressOf } from '../core/model'
import type { Wish } from '../core/model'
import type { Wishlist } from '../core/useWishlist'
import { Halo, Photo, Ruler, Stamp, filmDate, settle, spring } from './kit'

type CardProps = {
  wish: Wish; number: string; color?: string; fresh: boolean; justGot: boolean
  /** Amounts are drawn in this currency; passing it makes a memoised card redraw when it changes. */
  currency: string
  onOpen: (wish: Wish) => void; onSave: (wish: Wish) => void
}

export const WishCard = memo(function WishCard({ wish, number, color, fresh, justGot, onOpen, onSave }: CardProps) {
  const priced = wish.price !== null
  const funded = isFunded(wish)
  const got = wish.purchased
  return <article id={`wish-${wish.id}`} className={`card ${got ? 'got' : ''} ${fresh ? 'fresh' : ''}`} style={{ '--c': color } as CSSProperties}>
    <button className="card-hit" onClick={() => onOpen(wish)} aria-label={`${wish.title}${priced ? `, ${Math.round(progressOf(wish))}% saved` : ''}${got ? ', got it' : ''}`} />
    <div className="card-photo">
      <Photo wish={wish} color={color} />
      {priced && !got && !funded && <Halo value={progressOf(wish)} />}
      <span className="card-no imprint">No.{number}</span>
      {priced && !got && !funded && <span className="tag imprint">{money(wish.price!)}</span>}
      {funded && !got && <span className="ready-band">Fully saved</span>}
      {got && <Stamp fresh={justGot} sub={filmDate()}>Got it</Stamp>}
    </div>
    <div className="card-body">
      <div className="card-cat"><span className="swatch" /><span className="label">{wish.category}</span></div>
      <h3 className="card-title">{wish.title}</h3>
      <div className="card-foot">
        {priced ? <div className="money">
          <div className="money-line num"><span><b>{money(wish.saved)}</b></span><span>{Math.round(progressOf(wish))}%</span></div>
          <Ruler value={progressOf(wish)} label={`${wish.title}: saved so far`} />
        </div> : <div className="money card-someday">{got ? 'Yours now.' : 'Someday.'}</div>}
        {priced && !got && !funded && <button className="card-plus" onClick={() => onSave(wish)} aria-label={`Put money aside for ${wish.title}`}><Plus size={18} /></button>}
      </div>
    </div>
  </article>
})

type CatalogueProps = {
  list: Wishlist
  currency: string
  numbers: Map<string, string>
  colors: Map<string, string>
  fresh: string | null
  justGot: string | null
  searchOpen: boolean
  searchRef: RefObject<HTMLInputElement | null>
  onCloseSearch: () => void
  onOpen: (wish: Wish) => void
  onSave: (wish: Wish) => void
  onNew: () => void
  onNewCollection: () => void
  onEditCollection: (name: string) => void
}

export function Catalogue({ list, currency, numbers, colors, fresh, justGot, searchOpen, searchRef, onCloseSearch, onOpen, onSave, onNew, onNewCollection, onEditCollection }: CatalogueProps) {
  const { categories, wishes, filtered, activeCategory, setActiveCategory, showPurchased, setShowPurchased, query, setQuery, sort, setSort, totals } = list
  const tabs = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Keep the chosen tab in view when it is changed from elsewhere (a new collection, a deep link).
    // Only the tab strip scrolls sideways; scrollIntoView would also scroll the whole page.
    const strip = tabs.current
    const tab = strip?.querySelector<HTMLElement>('.tab.on')
    if (!strip || !tab) return
    const left = tab.offsetLeft - strip.offsetLeft
    if (left < strip.scrollLeft || left + tab.offsetWidth > strip.scrollLeft + strip.clientWidth) strip.scrollTo({ left: Math.max(0, left - 24), behavior: 'smooth' })
  }, [activeCategory])
  const scope = wishes.filter(wish => wish.purchased === showPurchased)
  const count = (name: string) => name === 'Everything' ? scope.length : scope.filter(wish => wish.category === name).length
  const animateLayout = filtered.length <= 40

  return <section id="catalogue" aria-label="Your wishes">
    <div className="index">
      <LayoutGroup id="index-tabs">
        <div className="tabs" ref={tabs} role="tablist" aria-label="Collections">
          {['Everything', ...categories.map(category => category.name)].map(name => <button key={name} role="tab" aria-selected={activeCategory === name}
            className={`tab ${activeCategory === name ? 'on' : ''}`} style={{ '--c': colors.get(name) } as CSSProperties} onClick={() => setActiveCategory(name)}>
            {name !== 'Everything' && <span className="swatch" />}{name}<span className="count">{count(name)}</span>
          </button>)}
          <button className="tab add" onClick={onNewCollection} aria-label="New collection"><Plus size={16} /> New</button>
        </div>
      </LayoutGroup>
      <div className="index-rule" />
    </div>

    {searchOpen && <motion.div className="searchbar" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={settle}>
      <Search size={18} />
      <input ref={searchRef} type="search" enterKeyHint="search" placeholder="Search titles, notes, tags" aria-label="Search wishes" value={query} onChange={event => setQuery(event.target.value)} />
      <button className="icon-btn" onClick={onCloseSearch} aria-label="Close search"><X size={18} /></button>
    </motion.div>}

    <div className="toolbar">
      <div className="switch2" role="group" aria-label="Show">
        {[{ on: !showPurchased, label: `Wanted ${totals.open}`, go: () => setShowPurchased(false) }, { on: showPurchased, label: `Got ${totals.granted}`, go: () => setShowPurchased(true) }].map(item =>
          <button key={item.label} className={item.on ? 'on' : ''} aria-pressed={item.on} onClick={item.go}>{item.on && <motion.span layoutId="switch-pill" className="pill" transition={spring} />}{item.label}</button>)}
      </div>
      <span className="spacer" />
      {activeCategory !== 'Everything' && <button className="icon-btn collection-edit" onClick={() => onEditCollection(activeCategory)} aria-label={`Edit the ${activeCategory} collection`}><Pencil size={17} /></button>}
      <label className="select-wrap"><span className="sr-only">Sort</span>
        <select value={sort} onChange={event => setSort(event.target.value)}>{SORTS.map(option => <option key={option}>{option}</option>)}</select>
        <ChevronDown size={15} />
      </label>
    </div>

    <div className="grid">
      <AnimatePresence mode="popLayout" initial={false}>
        {filtered.map((wish, index) => <motion.div key={wish.id} layout={animateLayout ? 'position' : false}
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.16 } }}
          transition={{ ...settle, delay: Math.min(index, 8) * 0.025 }}>
          <WishCard currency={currency} wish={wish} number={numbers.get(wish.id) ?? '000'} color={colors.get(wish.category)} fresh={fresh === wish.id} justGot={justGot === wish.id} onOpen={onOpen} onSave={onSave} />
        </motion.div>)}
      </AnimatePresence>
      {!filtered.length && <EmptyState query={query} showPurchased={showPurchased} category={activeCategory} onNew={onNew} onClear={() => { setQuery(''); setActiveCategory('Everything') }} onWanted={() => setShowPurchased(false)} />}
    </div>
  </section>
}

function EmptyState({ query, showPurchased, category, onNew, onClear, onWanted }: { query: string; showPurchased: boolean; category: string; onNew: () => void; onClear: () => void; onWanted: () => void }) {
  if (query.trim()) return <div className="empty"><Stamp>Not found</Stamp><h3>Nothing matches “{query.trim()}”.</h3><p>Try another word, or look in every collection.</p><button className="btn" onClick={onClear}>Clear search</button></div>
  if (showPurchased) return <div className="empty"><Stamp>Soon</Stamp><h3>Nothing here yet.</h3><p>When a wish comes true, mark it as got and it is kept here, stamped and dated.</p><button className="btn" onClick={onWanted}>See what you want</button></div>
  return <div className="empty"><Stamp>Empty</Stamp><h3>{category === 'Everything' ? 'Your list is empty.' : `Nothing in ${category} yet.`}</h3><p>Add the first thing you are hoping for.</p><button className="btn btn-red" onClick={onNew}><Plus size={18} /> Add a wish</button></div>
}
