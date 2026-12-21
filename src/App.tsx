import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowDownWideNarrow, ArrowUpRight, Bookmark, Check, ChevronDown,
  Heart, Layers3, Menu, MoreHorizontal, Plus, Search, X,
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

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    const targets = document.querySelectorAll('.overview-row, .collection-filter, .shelf-topline, .shelf-tools, .page-footer')
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' })
    targets.forEach(target => { target.classList.add('scroll-reveal'); observer.observe(target) })
    return () => observer.disconnect()
  }, [wishes, query, sort, activeCategory, showPurchased])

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
    <header className="site-header">
      <a className="brand-lockup" href="#top" aria-label="The Wish Book home"><span className="brand-seal"><Heart size={20} fill="currentColor" /></span><span className="brand-name">wish<br />book<span>.</span></span></a>
      <div className="header-aside">A little list of things to look forward to.</div>
      <nav className="header-controls" aria-label="Wish book controls">
        <button className={`header-tab ${!showPurchased ? 'header-tab-active' : ''}`} onClick={() => { setShowPurchased(false); setActiveCategory('Everything') }}>My wishes <span>{wishes.filter(wish => !wish.purchased).length}</span></button>
        <button className={`header-tab ${showPurchased ? 'header-tab-active' : ''}`} onClick={() => { setShowPurchased(true); setActiveCategory('Everything') }}>Already mine <span>{boughtCount}</span></button>
        <label className="header-search"><Search size={19} /><input ref={searchInput} aria-label="Search wishes" placeholder="Search your list" value={query} onChange={event => setQuery(event.target.value)} /><kbd>/</kbd></label>
        <button className="header-add" onClick={openNewWish}><Plus size={19} /> <span>New wish</span></button>
        <button className="header-menu" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Open collections"><Menu size={22} /></button>
      </nav>
    </header>

    <main id="top" className="wish-page">
      <section className="hero-panel">
        <div className="hero-copy">
          <div className="hero-overline"><span>✳</span> MAYA’S WISH BOOK</div>
          <h1>{showPurchased ? <>The things<br />that made it <em>home.</em></> : <>Good things<br />are on their <em>way.</em></>}</h1>
          <p>{showPurchased ? 'Little reminders that good things do happen.' : 'Big plans, small comforts, faraway places. Keep the things you look forward to.'}</p>
          {!showPurchased && <button className="hero-button" onClick={openNewWish}>Put a wish on the list <ArrowUpRight size={18} /></button>}
          <div className="hero-private"><span className="private-line" />Just for you. Change your mind whenever.</div>
        </div>
        <div className="hero-art" onPointerMove={event => { if (event.pointerType !== 'mouse') return; const bounds = event.currentTarget.getBoundingClientRect(); const x = (event.clientX - bounds.left) / bounds.width - .5; const y = (event.clientY - bounds.top) / bounds.height - .5; event.currentTarget.style.setProperty('--scene-x', `${(x * 7).toFixed(2)}deg`); event.currentTarget.style.setProperty('--scene-y', `${(-y * 7).toFixed(2)}deg`) }} onPointerLeave={event => { event.currentTarget.style.setProperty('--scene-x', '0deg'); event.currentTarget.style.setProperty('--scene-y', '0deg') }} aria-label="A few things to look forward to">
          <div className="art-sun" />
          <div className="wish-orbit wish-orbit-wide"><i /></div>
          <div className="wish-orbit wish-orbit-tall"><i /></div>
          <span className="light-particle particle-one">✦</span><span className="light-particle particle-two">✧</span><span className="light-particle particle-three">✦</span>
          <div className="hero-photo hero-photo-back"><img src={wishes[1]?.image} alt="A place to visit one day" /><span>GO SOMEWHERE</span></div>
          <div className="hero-photo hero-photo-front"><img src={wishes[0]?.image} alt="A cozy thing for home" /><span>MAKE ROOM FOR IT</span></div>
          <div className="hero-note"><span>good things<br />take time</span><Heart size={18} /></div>
          <span className="hero-star hero-star-one">✳</span><span className="hero-star hero-star-two">✳</span>
          <div className="hero-counter"><span>01</span><span>—</span><span>WHAT’S NEXT</span></div>
        </div>
      </section>

      <section className="overview-row" aria-label="Wishlist summary">
        <div className="overview-cell"><strong>{wishes.filter(wish => !wish.purchased).length.toString().padStart(2, '0')}</strong><span>wishes on your list</span></div>
        <div className="overview-cell"><strong>{money(savedTotal)}</strong><span>saved toward them</span></div>
        <div className="overview-goal"><div><span>{goalTotal ? 'Your savings progress' : 'No need to put a price on every wish'}</span>{goalTotal > 0 && <b>{Math.round(Math.min(100, savedTotal / goalTotal * 100))}%</b>}</div><div className="overview-track"><span style={{ width: `${goalTotal ? Math.min(100, savedTotal / goalTotal * 100) : 0}%` }} /></div></div>
      </section>

      <section className={`collection-filter ${mobileMenu ? 'collection-filter-open' : ''}`} aria-label="Filter by collection">
        <span className="filter-title">Collections</span>
        <div className="collection-buttons">
          <button className={`collection-chip ${activeCategory === 'Everything' && !showPurchased ? 'collection-chip-active' : ''}`} onClick={() => { setActiveCategory('Everything'); setShowPurchased(false); setMobileMenu(false) }}>Everything <span>{wishes.filter(wish => !wish.purchased).length}</span></button>
          {categories.map(category => <button key={category.name} className={`collection-chip ${activeCategory === category.name && !showPurchased ? 'collection-chip-active' : ''}`} onClick={() => { setActiveCategory(category.name); setShowPurchased(false); setMobileMenu(false) }}><i style={{ background: category.color }} />{category.name}<span>{wishes.filter(wish => wish.category === category.name && !wish.purchased).length}</span></button>)}
        </div>
        <button className="new-collection-button" onClick={() => { setModal('category'); setMobileMenu(false) }}><Plus size={17} /><span>New collection</span></button>
      </section>

      <section className="wish-shelf">
        <div className="shelf-topline"><div><div className="shelf-kicker">{showPurchased ? 'SAVED FOR THE MEMORY BOX' : query ? 'LOOKING THROUGH YOUR LIST' : activeCategory === 'Everything' ? 'A FEW THINGS ON YOUR MIND' : activeCategory.toUpperCase()}</div><h2>{showPurchased ? 'Already yours.' : query ? 'Found it.' : activeCategory === 'Everything' ? 'What I’m wishing for' : activeCategory}</h2><p>{showPurchased ? 'Little things worth remembering.' : 'Keep looking forward.'}</p></div><button className="shelf-add" onClick={openNewWish}><Plus size={19} /> Add a wish</button></div>
        <div className="shelf-tools"><span>{filtered.length} {filtered.length === 1 ? 'wish' : 'wishes'}</span><label className="sort-select"><ArrowDownWideNarrow size={17} /><select value={sort} onChange={event => setSort(event.target.value)} aria-label="Sort wishes"><option>Newest first</option><option>Price: low to high</option><option>Most wanted</option></select><ChevronDown size={15} /></label></div>
        {filtered.length ? <div className="wish-grid">{filtered.map((wish, index) => <article className={`wish-card wish-card-${index % 3}`} key={wish.id} onPointerMove={event => { if (event.pointerType !== 'mouse') return; const bounds = event.currentTarget.getBoundingClientRect(); const x = (event.clientX - bounds.left) / bounds.width - .5; const y = (event.clientY - bounds.top) / bounds.height - .5; event.currentTarget.style.setProperty('--tilt-x', `${(x * 5).toFixed(2)}deg`); event.currentTarget.style.setProperty('--tilt-y', `${(-y * 5).toFixed(2)}deg`) }} onPointerLeave={event => { event.currentTarget.style.setProperty('--tilt-x', '0deg'); event.currentTarget.style.setProperty('--tilt-y', '0deg') }}>
          <div className="wish-visual"><img src={wish.image} alt={wish.title} loading="lazy" onError={event => { event.currentTarget.src = 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1000&q=85' }} /><span className="wish-kind">{wish.kind}</span><button className="wish-edit" onClick={() => openEdit(wish)} aria-label={`Edit ${wish.title}`}><MoreHorizontal size={22} /></button>{wish.priority === 'High' && !wish.purchased && <span className="wish-priority">A favourite ✳</span>}</div>
          <div className="wish-content"><div className="wish-meta"><span className="meta-dot" style={{ background: categories.find(category => category.name === wish.category)?.color ?? '#c9694e' }} />{wish.category}<span className="wish-date">{wish.date}</span></div><button className="wish-title-button" onClick={() => openEdit(wish)}><h3>{wish.title}</h3></button>{wish.note && <p className="wish-note">{wish.note}</p>}
            {wish.price !== null ? <div className="wish-fund"><div className="fund-head"><span>{wish.saved >= wish.price ? <><Check size={15} /> Ready when you are</> : 'Saving toward it'}</span><strong>{money(wish.saved)} <small>of {money(wish.price)}</small></strong></div><div className="fund-track"><span style={{ width: `${Math.min(100, wish.saved / wish.price * 100)}%` }} /></div><div className="fund-bottom"><span>{wish.saved >= wish.price ? 'All yours, if you want it.' : `${Math.round(wish.saved / wish.price * 100)}% there`}</span><button onClick={() => { const amount = window.prompt('How much would you like to add to your savings?', '25'); if (amount !== null && Number(amount) > 0) persistWishes(wishes.map(item => item.id === wish.id ? { ...item, saved: item.saved + Number(amount) } : item)) }}>+ Add savings</button></div></div> : <div className="wish-thought"><span><Bookmark size={15} /> A wish without a price tag</span><button onClick={() => openEdit(wish)}>Add a goal</button></div>}
            <div className="wish-actions">{wish.url && <a href={wish.url} target="_blank" rel="noreferrer">See the link <ArrowUpRight size={15} /></a>}<button onClick={() => togglePurchased(wish)}>{wish.purchased ? <><ArrowUpRight size={15} /> Back on my list</> : <><Check size={16} /> It’s mine</>}</button></div>
          </div>
        </article>)}</div> : <div className="empty-pages"><span className="empty-flower">✳</span><h3>This page is still waiting.</h3><p>{query ? 'Nothing turned up. Try a different search.' : 'There’s space for something you’ve been thinking about.'}</p><button onClick={query ? () => setQuery('') : openNewWish}>{query ? 'Clear search' : 'Put a wish on the list'} <ArrowUpRight size={16} /></button></div>}
      </section>
      <footer className="page-footer"><span>Keep a little room for what comes next.</span><Heart size={17} fill="currentColor" /></footer>
    </main>

    {modal && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setModal(null) }}><div className={`wish-modal ${modal === 'category' ? 'collection-modal' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-topline"><span>{modal === 'wish' ? editing ? 'EDIT A WISH' : 'MAKE A NOTE OF IT' : 'YOUR COLLECTIONS'}</span><button onClick={() => setModal(null)} aria-label="Close"><X size={20} /></button></div><h2 id="modal-title">{modal === 'wish' ? editing ? 'Change the details.' : 'What are you wishing for?' : 'A new collection.'}</h2><p className="modal-intro">{modal === 'wish' ? 'Add as much or as little as you like.' : 'Give a group of wishes a place of its own.'}</p>
      {modal === 'wish' ? <form className="wish-form" onSubmit={saveWish}><label className="field full-field"><span>Wish name <b>*</b></span><input autoFocus required maxLength={80} placeholder="A long weekend by the sea…" value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></label><div className="form-row"><label className="field"><span>Collection</span><select value={form.category} onChange={event => setForm({ ...form, category: event.target.value })}>{categories.map(category => <option key={category.name}>{category.name}</option>)}</select></label><label className="field"><span>Type</span><select value={form.kind} onChange={event => setForm({ ...form, kind: event.target.value })}><option>Object</option><option>Somewhere</option><option>An afternoon</option><option>A someday</option><option>A milestone</option><option>Other</option></select></label></div><div className="form-row"><label className="field"><span>Price or goal <small>optional</small></span><div className="input-prefix"><i>$</i><input type="number" min="0" placeholder="0" value={form.price} onChange={event => setForm({ ...form, price: event.target.value })} /></div></label><label className="field"><span>Already saved <small>optional</small></span><div className="input-prefix"><i>$</i><input type="number" min="0" placeholder="0" value={form.saved} onChange={event => setForm({ ...form, saved: event.target.value })} /></div></label></div><label className="field full-field"><span>A note for later</span><textarea rows={2} maxLength={200} placeholder="Why does this one stay with you?" value={form.note} onChange={event => setForm({ ...form, note: event.target.value })} /></label><div className="form-row"><label className="field"><span>Picture <small>optional</small></span><input type="text" placeholder="Paste an image link" value={form.image.startsWith('data:') ? 'Your picture is ready' : form.image} onChange={event => setForm({ ...form, image: event.target.value })} /><label className="upload-link"><input type="file" accept="image/*" onChange={event => setImageFile(event.target.files?.[0])} /><span><Plus size={14} /> Or upload a picture</span></label></label><label className="field"><span>Priority</span><select value={form.priority} onChange={event => setForm({ ...form, priority: event.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></label></div><div className="form-row"><label className="field"><span>Link <small>optional</small></span><input type="url" placeholder="https://…" value={form.url} onChange={event => setForm({ ...form, url: event.target.value })} /></label><label className="field"><span>Tags <small>separate with commas</small></span><input placeholder="Travel, with Sam…" value={form.tags} onChange={event => setForm({ ...form, tags: event.target.value })} /></label></div><div className="form-actions">{editing && <button type="button" className="delete-button" onClick={() => removeWish(editing)}>Remove wish</button>}<button type="button" className="cancel-button" onClick={() => setModal(null)}>Cancel</button><button className="submit-button" type="submit">{editing ? 'Save changes' : 'Save this wish'} <ArrowUpRight size={17} /></button></div></form> : <form className="wish-form" onSubmit={saveCategory}><label className="field full-field"><span>Collection name <b>*</b></span><input autoFocus required maxLength={35} placeholder="For the little luxuries…" value={categoryName} onChange={event => setCategoryName(event.target.value)} /></label><div className="new-section-note"><span className="new-section-number">{String(categories.length + 1).padStart(2, '0')}</span><div><b>{categoryName || 'A name for this collection'}</b><small>A place for wishes that belong together.</small></div><Layers3 size={20} /></div><div className="form-actions"><button type="button" className="cancel-button" onClick={() => setModal(null)}>Cancel</button><button className="submit-button" type="submit">Create collection <Plus size={17} /></button></div></form>}</div></div>}
    {notice && <div className="notice-toast"><span>✳</span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={16} /></button></div>}
  </div>
}
