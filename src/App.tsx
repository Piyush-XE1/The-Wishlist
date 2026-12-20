import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowDownWideNarrow, ArrowUpRight, Bookmark, Check, ChevronDown, CircleHelp,
  Heart, Layers3, Menu, MoreHorizontal, Plus, Search, Sparkles, Tag, X,
} from 'lucide-react'

type Wish = {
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
type Category = { name: string; color: string }

const defaultCategories: Category[] = [
  { name: 'For the home', color: '#c9694e' },
  { name: 'Little adventures', color: '#617966' },
  { name: 'Someday soon', color: '#7773a2' },
  { name: 'The big ones', color: '#c39a42' },
]
const defaultWishes: Wish[] = [
  { id: 'w1', title: 'A proper reading chair', category: 'For the home', kind: 'Object', price: 680, saved: 240, image: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=1000&q=85', note: 'The one by &Tradition. In that mossy green.', priority: 'High', date: '2 days ago', purchased: false, url: '', tags: ['Living room', 'Design'] },
  { id: 'w2', title: 'A slow weekend in Kyoto', category: 'Little adventures', kind: 'Somewhere', price: 1200, saved: 450, image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1000&q=85', note: 'No itinerary. Just tiny streets, tea, and time.', priority: 'High', date: 'Last week', purchased: false, url: '', tags: ['Travel', 'With Sam'] },
  { id: 'w3', title: 'The little blue vase', category: 'For the home', kind: 'Object', price: 84, saved: 84, image: 'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=1000&q=85', note: 'Hand-thrown, slightly wonky, completely lovely.', priority: 'Medium', date: '3 weeks ago', purchased: false, url: '', tags: ['Ceramics'] },
  { id: 'w4', title: 'Learn to make pasta', category: 'Someday soon', kind: 'An afternoon', price: null, saved: 0, image: 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=1000&q=85', note: 'A Sunday class, preferably with a long lunch after.', priority: 'Low', date: '1 month ago', purchased: false, url: '', tags: ['Learn something'] },
  { id: 'w5', title: 'A camera for everyday', category: 'The big ones', kind: 'Object', price: 1499, saved: 510, image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=85', note: 'Small enough to bring everywhere. Fujifilm X100VI.', priority: 'Medium', date: '1 month ago', purchased: false, url: '', tags: ['For later'] },
  { id: 'w6', title: 'A garden, even a tiny one', category: 'Someday soon', kind: 'A someday', price: null, saved: 0, image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=1000&q=85', note: 'Somewhere to grow tomatoes and eat breakfast outside.', priority: 'Low', date: '2 months ago', purchased: false, url: '', tags: ['Someday'] },
]
const blankForm = { title: '', category: 'For the home', kind: 'Object', price: '', saved: '', image: '', note: '', priority: 'Medium', url: '', tags: '' }
const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value)

export default function App() {
  const [wishes, setWishes] = useState<Wish[]>(() => {
    try { const value = localStorage.getItem('wishlist-items-v1'); return value ? JSON.parse(value) as Wish[] : defaultWishes } catch { return defaultWishes }
  })
  const [categories, setCategories] = useState<Category[]>(() => {
    try { const value = localStorage.getItem('wishlist-categories-v1'); return value ? JSON.parse(value) as Category[] : defaultCategories } catch { return defaultCategories }
  })
  const [activeCategory, setActiveCategory] = useState('Everything')
  const [showPurchased, setShowPurchased] = useState(false)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('Newest first')
  const [modal, setModal] = useState<'wish' | 'category' | null>(null)
  const [editing, setEditing] = useState<Wish | null>(null)
  const [form, setForm] = useState(blankForm)
  const [categoryName, setCategoryName] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [notice, setNotice] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const editingText = target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '')
      if (event.key === '/' && !editingText) {
        event.preventDefault()
        searchInput.current?.focus()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])

  const persistWishes = (next: Wish[]) => {
    setWishes(next)
    try { localStorage.setItem('wishlist-items-v1', JSON.stringify(next)) } catch { setNotice('This image may be too large to save in this browser.') }
  }
  const filtered = useMemo(() => {
    let items = wishes.filter(wish => showPurchased ? wish.purchased : !wish.purchased)
    if (activeCategory !== 'Everything') items = items.filter(wish => wish.category === activeCategory)
    const needle = query.trim().toLowerCase()
    if (needle) items = items.filter(wish => [wish.title, wish.category, wish.kind, wish.note, ...wish.tags].join(' ').toLowerCase().includes(needle))
    if (sort === 'Price: low to high') items = [...items].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
    if (sort === 'Most wanted') items = [...items].sort((a, b) => ['High', 'Medium', 'Low'].indexOf(a.priority) - ['High', 'Medium', 'Low'].indexOf(b.priority))
    if (sort === 'Newest first') items = [...items].sort((a, b) => b.id.localeCompare(a.id))
    return items
  }, [wishes, activeCategory, showPurchased, query, sort])
  const savedTotal = wishes.filter(wish => !wish.purchased).reduce((sum, wish) => sum + wish.saved, 0)
  const goalTotal = wishes.filter(wish => !wish.purchased).reduce((sum, wish) => sum + (wish.price ?? 0), 0)
  const boughtCount = wishes.filter(wish => wish.purchased).length

  const announce = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 2800) }
  const openNewWish = () => {
    setEditing(null)
    setForm({ ...blankForm, category: categories[0]?.name ?? 'For the home' })
    setModal('wish')
  }
  const openEdit = (wish: Wish) => {
    setEditing(wish)
    setForm({ title: wish.title, category: wish.category, kind: wish.kind, price: wish.price?.toString() ?? '', saved: wish.saved.toString(), image: wish.image, note: wish.note, priority: wish.priority, url: wish.url, tags: wish.tags.join(', ') })
    setModal('wish')
  }
  const saveWish = (event: FormEvent) => {
    event.preventDefault()
    const title = form.title.trim()
    if (!title) return
    const wish: Wish = {
      id: editing?.id ?? `w${Date.now()}`, title, category: form.category, kind: form.kind,
      price: form.price ? Math.max(0, Number(form.price)) : null, saved: form.saved ? Math.max(0, Number(form.saved)) : 0,
      image: form.image.trim() || 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1000&q=85',
      note: form.note.trim(), priority: form.priority, date: editing?.date ?? 'Just now', purchased: editing?.purchased ?? false,
      url: form.url.trim(), tags: form.tags.split(',').map(tag => tag.trim()).filter(Boolean),
    }
    persistWishes(editing ? wishes.map(item => item.id === wish.id ? wish : item) : [wish, ...wishes])
    setModal(null)
    setEditing(null)
    announce(editing ? 'Wish updated.' : 'Tucked away for later.')
  }
  const saveCategory = (event: FormEvent) => {
    event.preventDefault()
    const name = categoryName.trim()
    if (!name || categories.some(category => category.name.toLowerCase() === name.toLowerCase())) return
    const next = [...categories, { name, color: ['#c9694e', '#617966', '#7773a2', '#c39a42'][categories.length % 4] }]
    setCategories(next)
    localStorage.setItem('wishlist-categories-v1', JSON.stringify(next))
    setActiveCategory(name)
    setCategoryName('')
    setModal(null)
  }
  const togglePurchased = (wish: Wish) => {
    persistWishes(wishes.map(item => item.id === wish.id ? { ...item, purchased: !item.purchased } : item))
    announce(wish.purchased ? 'Back on the list.' : 'One for the memory box.')
  }
  const removeWish = (wish: Wish) => {
    if (!window.confirm(`Remove “${wish.title}” from your wish book?`)) return
    persistWishes(wishes.filter(item => item.id !== wish.id))
    setModal(null)
    announce('Wish removed.')
  }
  const setImageFile = (file?: File) => {
    if (!file) return
    if (file.size > 1_500_000) { announce('Choose an image smaller than 1.5 MB.'); return }
    const reader = new FileReader()
    reader.onload = () => setForm(current => ({ ...current, image: String(reader.result) }))
    reader.readAsDataURL(file)
  }

  return <div className="wishbook-app">
    <header className="masthead">
      <a className="wordmark" href="#top" aria-label="The Wish Book home"><span className="wordmark-stamp"><Heart size={16} fill="currentColor" /></span><span>the wish book<span className="wordmark-dot">.</span></span></a>
      <div className="masthead-center"><span className="motto-line" />A PERSONAL ARCHIVE OF WHAT-IFS<span className="motto-line" /></div>
      <nav className="masthead-actions" aria-label="Main navigation">
        <button className={`top-nav-link ${!showPurchased ? 'selected' : ''}`} onClick={() => { setShowPurchased(false); setActiveCategory('Everything') }}>The list <sup>{wishes.filter(wish => !wish.purchased).length.toString().padStart(2, '0')}</sup></button>
        <button className={`top-nav-link ${showPurchased ? 'selected' : ''}`} onClick={() => { setShowPurchased(true); setActiveCategory('Everything') }}>Kept <sup>{boughtCount.toString().padStart(2, '0')}</sup></button>
        <div className="masthead-search"><Search size={15} /><input ref={searchInput} aria-label="Search your wishes" placeholder="Find something…" value={query} onChange={event => setQuery(event.target.value)} /><kbd>/</kbd></div>
        <button className="masthead-help" aria-label="About this wishlist" onClick={() => announce('Your wish book stays in this browser, just for you.')}><CircleHelp size={17} /></button>
        <button className="mobile-nav-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle collections"><Menu size={18} /></button>
      </nav>
    </header>

    <main id="top" className="book-page">
      <div className="edition-line"><span>EDITION NO. 01</span><span className="edition-rule" /><span>MAYA PARKER’S WISH BOOK</span><span className="edition-date">A LITTLE ROOM FOR LATER <Sparkles size={12} /></span></div>
      <section className="cover-story">
        <div className="cover-copy">
          <div className="cover-kicker"><span className="kicker-spark">✳</span> A GOOD PLACE TO BEGIN</div>
          <h1>{showPurchased ? <>Some wishes<br />found their <i>way home.</i></> : <>Things I haven’t<br />met <i>yet.</i></>}</h1>
          <p>{showPurchased ? 'Little reminders that good things do happen.' : 'A list for the objects, places, and almost-impossible little plans you keep coming back to.'}</p>
          {!showPurchased && <button className="cover-cta" onClick={openNewWish}>Put a wish in here <ArrowUpRight size={15} /></button>}
          <div className="cover-footnote"><span className="footnote-dash" />Keep it close. Change your mind. That’s what it’s for.</div>
        </div>
        <div className="cover-art" aria-label="A little collage of wishes">
          <div className="art-paper-grid" />
          <div className="collage-photo collage-photo-one"><img src={wishes[0]?.image} alt="A wish for a cozy chair" /><span>01 / STAY IN</span></div>
          <div className="collage-photo collage-photo-two"><img src={wishes[1]?.image} alt="A wish to travel" /><span>02 / GO FAR</span></div>
          <div className="collage-photo collage-photo-three"><img src={wishes[2]?.image} alt="A little wish for home" /><span>03 / KEEP CLOSE</span></div>
          <div className="cover-seal"><span>WISH<br />&amp; WONDER</span><Heart size={19} /></div>
          <div className="art-scribble">things<br />to look<br />forward to <span>↗</span></div>
          <span className="art-star star-one">✳</span><span className="art-star star-two">✳</span>
        </div>
      </section>

      <section className="ledger-strip" aria-label="Wishlist overview">
        <div className="ledger-caption"><span className="ledger-index">01</span><span>THE LITTLE LEDGER</span></div>
        <div className="ledger-stat"><strong>{wishes.filter(wish => !wish.purchased).length.toString().padStart(2, '0')}</strong><span>things on the list</span></div>
        <div className="ledger-stat"><strong>{money(savedTotal)}</strong><span>put aside, slowly</span></div>
        <div className="ledger-stat ledger-progress-stat"><div className="ledger-progress-head"><span>THE SAVING STRETCH</span><span>{goalTotal ? `${Math.round(Math.min(100, savedTotal / goalTotal * 100))}%` : '—'}</span></div><div className="ledger-track"><span style={{ width: `${goalTotal ? Math.min(100, savedTotal / goalTotal * 100) : 0}%` }} /></div><span className="ledger-caption-small">One little bit at a time.</span></div>
        <div className="ledger-aside">No rush.<br /><i>Really.</i></div>
      </section>

      <div className="catalogue-layout">
        <aside className={`collection-rail ${mobileMenu ? 'collection-rail-open' : ''}`}>
          <div className="rail-heading"><span>THE INDEX</span><span className="rail-flower">✳</span></div>
          <button className={`index-link ${activeCategory === 'Everything' && !showPurchased ? 'index-active' : ''}`} onClick={() => { setActiveCategory('Everything'); setShowPurchased(false); setMobileMenu(false) }}><span className="index-number">00</span><span>Everything</span><span className="index-count">{wishes.filter(wish => !wish.purchased).length}</span></button>
          {categories.map((category, index) => <button key={category.name} className={`index-link ${activeCategory === category.name && !showPurchased ? 'index-active' : ''}`} onClick={() => { setActiveCategory(category.name); setShowPurchased(false); setMobileMenu(false) }}><span className="index-number">{String(index + 1).padStart(2, '0')}</span><span className="index-color" style={{ background: category.color }} /><span className="index-name">{category.name}</span><span className="index-count">{wishes.filter(wish => wish.category === category.name && !wish.purchased).length}</span></button>)}
          <button className="add-index" onClick={() => { setModal('category'); setMobileMenu(false) }}><span className="add-index-plus">+</span>Make a new section</button>
          <div className="rail-bottom-note"><div className="tiny-flower">✳</div><p>A wish doesn’t need a reason.<br />Or a price tag, for that matter.</p><button onClick={openNewWish}>Add a daydream <ArrowUpRight size={12} /></button></div>
        </aside>

        <section className="wish-shelf">
          <div className="shelf-heading"><div><div className="shelf-overline"><span>{showPurchased ? 'THE THINGS THAT CAME TRUE' : activeCategory === 'Everything' ? 'FRESHLY FILED' : 'A LITTLE COLLECTION'}</span><span className="shelf-overline-dots">•••</span></div><h2>{showPurchased ? 'Kept close' : query ? 'Found in the pages' : activeCategory === 'Everything' ? 'On my mind, lately' : activeCategory}</h2><p>{showPurchased ? 'A place to remember what made its way home.' : 'A collection of things to look forward to.'}</p></div><button className="add-wish-button" onClick={openNewWish}><span>+</span> Add a wish</button></div>
          <div className="shelf-toolbar"><span className="result-count">SHOWING <b>{String(filtered.length).padStart(2, '0')}</b> {showPurchased ? 'KEPT THINGS' : 'WISHES'}</span><label className="sort-select"><ArrowDownWideNarrow size={13} /><select value={sort} onChange={event => setSort(event.target.value)} aria-label="Sort wishes"><option>Newest first</option><option>Price: low to high</option><option>Most wanted</option></select><ChevronDown size={12} /></label></div>
          {filtered.length ? <div className="wish-grid">{filtered.map((wish, index) => <article className={`wish-card wish-card-${index % 3}`} key={wish.id}>
            <div className="wish-image-frame"><img src={wish.image} alt={wish.title} loading="lazy" onError={event => { event.currentTarget.src = 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1000&q=85' }} /><div className="image-caption"><span>{wish.kind}</span><span className="image-caption-index">{String(index + 1).padStart(2, '0')} / {String(filtered.length).padStart(2, '0')}</span></div><button className="wish-more" onClick={() => openEdit(wish)} aria-label={`Edit ${wish.title}`}><MoreHorizontal size={18} /></button>{wish.priority === 'High' && !wish.purchased && <div className="favourite-mark"><span>✳</span> BACK OF MY MIND</div>}</div>
            <div className="wish-card-content"><div className="wish-category-line"><span className="wish-category-dot" style={{ background: categories.find(category => category.name === wish.category)?.color ?? '#c9694e' }} />{wish.category}<span className="wish-added">{wish.date}</span></div><button className="wish-title-button" onClick={() => openEdit(wish)}><h3>{wish.title}</h3></button>{wish.note && <p className="wish-note">{wish.note}</p>}
              {wish.tags.length > 0 && <div className="wish-tags">{wish.tags.slice(0, 2).map(tag => <span key={tag}><Tag size={10} />{tag}</span>)}</div>}
              {wish.price !== null ? <div className="wish-saving"><div className="saving-amounts"><span>{wish.saved >= wish.price ? <><Check size={12} /> READY WHEN YOU ARE</> : 'A LITTLE SET ASIDE'}</span><b>{money(wish.saved)} <small>/ {money(wish.price)}</small></b></div><div className="saving-road"><span className="saving-fill" style={{ width: `${Math.min(100, wish.saved / wish.price * 100)}%` }} /><i className="road-dot" style={{ left: `${Math.min(100, wish.saved / wish.price * 100)}%` }} /></div><div className="saving-footer"><span>{wish.saved >= wish.price ? 'All yours, if you want it.' : `${Math.round(wish.saved / wish.price * 100)}% of the way`}</span><button onClick={() => { const amount = window.prompt('How much would you like to put aside?', '25'); if (amount !== null && Number(amount) > 0) persistWishes(wishes.map(item => item.id === wish.id ? { ...item, saved: item.saved + Number(amount) } : item)) }}>+ add a little</button></div></div> : <div className="wish-no-price"><span><Bookmark size={12} /> A wish without a number.</span><button onClick={() => openEdit(wish)}>Set a budget</button></div>}
              <div className="wish-card-footer"><span>FILED UNDER <b>{wish.category.toUpperCase()}</b></span><button className="make-it-mine" onClick={() => togglePurchased(wish)}>{wish.purchased ? <><ArrowUpRight size={12} /> Back on the list</> : <><Check size={12} /> It’s mine</>}</button></div>
            </div>
          </article>)}</div> : <div className="empty-pages"><span className="empty-flower">✳</span><div className="empty-page-title">This page is still waiting.</div><p>{query ? 'Nothing turned up. Try another little search.' : 'There’s room for something you’ve been thinking about.'}</p><button onClick={query ? () => setQuery('') : openNewWish}>{query ? 'Clear search' : 'Put a wish in here'} <ArrowUpRight size={14} /></button></div>}
        </section>
      </div>
      <footer className="book-footer"><span>THE WISH BOOK <i>·</i> A PERSONAL ARCHIVE</span><span>None of this has to make sense to anyone else. <span className="footer-heart">♥</span></span><span>PAGE 01</span></footer>
    </main>

    {modal && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setModal(null) }}><div className={`wish-modal ${modal === 'category' ? 'collection-modal' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-topline"><span>{modal === 'wish' ? editing ? 'MAKE A SMALL CHANGE' : 'ADD A NEW PAGE' : 'ADD TO THE INDEX'}</span><button onClick={() => setModal(null)} aria-label="Close"><X size={18} /></button></div><h2 id="modal-title">{modal === 'wish' ? editing ? 'A little edit.' : 'What’s on your mind?' : 'A new section.'}</h2><p className="modal-intro">{modal === 'wish' ? 'A thing, a feeling, an almost-impossible someday. It all belongs here.' : 'Give a group of wishes a place of their own.'}</p>
      {modal === 'wish' ? <form className="wish-form" onSubmit={saveWish}><label className="field full-field"><span>Call it something <b>*</b></span><input autoFocus required maxLength={80} placeholder="A long weekend by the sea…" value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></label><div className="form-row"><label className="field"><span>Section</span><select value={form.category} onChange={event => setForm({ ...form, category: event.target.value })}>{categories.map(category => <option key={category.name}>{category.name}</option>)}</select></label><label className="field"><span>What sort of wish?</span><select value={form.kind} onChange={event => setForm({ ...form, kind: event.target.value })}><option>Object</option><option>Somewhere</option><option>An afternoon</option><option>A someday</option><option>A milestone</option><option>Other</option></select></label></div><div className="form-row"><label className="field"><span>Price or goal <small>if there is one</small></span><div className="input-prefix"><i>$</i><input type="number" min="0" placeholder="0" value={form.price} onChange={event => setForm({ ...form, price: event.target.value })} /></div></label><label className="field"><span>Already tucked away</span><div className="input-prefix"><i>$</i><input type="number" min="0" placeholder="0" value={form.saved} onChange={event => setForm({ ...form, saved: event.target.value })} /></div></label></div><label className="field full-field"><span>A note to future you</span><textarea rows={2} maxLength={200} placeholder="Why does this one keep coming back?" value={form.note} onChange={event => setForm({ ...form, note: event.target.value })} /></label><div className="form-row"><label className="field"><span>Picture <small>optional</small></span><input type="text" placeholder="Paste an image link" value={form.image.startsWith('data:') ? 'Your picture is ready' : form.image} onChange={event => setForm({ ...form, image: event.target.value })} /><label className="upload-link"><input type="file" accept="image/*" onChange={event => setImageFile(event.target.files?.[0])} /><span><Plus size={12} /> or upload a picture</span></label></label><label className="field"><span>How much do you want it?</span><select value={form.priority} onChange={event => setForm({ ...form, priority: event.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></label></div><div className="form-row"><label className="field"><span>A link to it <small>optional</small></span><input type="url" placeholder="https://…" value={form.url} onChange={event => setForm({ ...form, url: event.target.value })} /></label><label className="field"><span>Small labels <small>separate with commas</small></span><input placeholder="For later, with Sam…" value={form.tags} onChange={event => setForm({ ...form, tags: event.target.value })} /></label></div><div className="form-actions">{editing && <button type="button" className="delete-button" onClick={() => removeWish(editing)}>Remove this wish</button>}<button type="button" className="cancel-button" onClick={() => setModal(null)}>Never mind</button><button className="submit-button" type="submit">{editing ? 'Keep the changes' : 'Tuck it away'} <ArrowUpRight size={14} /></button></div></form> : <form className="wish-form" onSubmit={saveCategory}><label className="field full-field"><span>What shall we call it? <b>*</b></span><input autoFocus required maxLength={35} placeholder="Tiny luxuries, maybe someday…" value={categoryName} onChange={event => setCategoryName(event.target.value)} /></label><div className="new-section-note"><span className="new-section-number">{String(categories.length + 1).padStart(2, '0')}</span><div><b>{categoryName || 'A name for this page'}</b><small>Your own little corner of the wish book.</small></div><Layers3 size={17} /></div><div className="form-actions"><button type="button" className="cancel-button" onClick={() => setModal(null)}>Never mind</button><button className="submit-button" type="submit">Make a section <Plus size={14} /></button></div></form>}</div></div>}
    {notice && <div className="notice-toast"><span>✳</span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={13} /></button></div>}
  </div>
}
