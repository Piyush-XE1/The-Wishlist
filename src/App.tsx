import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowDownUp, ArrowRight, Bookmark, Check, ChevronDown, CircleHelp,
  Heart, Layers3, ListFilter, Menu, MoreHorizontal, Plus, Search,
  Sparkles, Tag, X,
} from 'lucide-react'

type Wish = {
  id: string; title: string; category: string; kind: string; price: number | null; saved: number;
  image: string; note: string; priority: string; date: string; purchased: boolean; url: string; tags: string[]
}
type Category = { name: string; icon: string; color: string }

const initialCategories: Category[] = [
  { name: 'Everything', icon: 'all', color: '#a1aa8a' },
  { name: 'For the home', icon: 'home', color: '#d79e7c' },
  { name: 'Little adventures', icon: 'compass', color: '#86a493' },
  { name: 'Someday soon', icon: 'spark', color: '#a89ac2' },
  { name: 'The big ones', icon: 'target', color: '#d5b768' },
]
const initialWishes: Wish[] = [
  { id: 'w1', title: 'A proper reading chair', category: 'For the home', kind: 'Product', price: 680, saved: 240, image: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=900&q=85', note: 'The one by &Tradition. In that mossy green.', priority: 'High', date: 'Added 2 days ago', purchased: false, url: '', tags: ['Living room', 'Design'] },
  { id: 'w2', title: 'A slow weekend in Kyoto', category: 'Little adventures', kind: 'Experience', price: 1200, saved: 450, image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=900&q=85', note: 'No itinerary. Just tiny streets, tea, and time.', priority: 'High', date: 'Added last week', purchased: false, url: '', tags: ['Travel', 'With Sam'] },
  { id: 'w3', title: 'The little blue vase', category: 'For the home', kind: 'Product', price: 84, saved: 84, image: 'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=900&q=85', note: 'Hand-thrown, slightly wonky, completely lovely.', priority: 'Medium', date: 'Added 3 weeks ago', purchased: false, url: '', tags: ['Ceramics'] },
  { id: 'w4', title: 'Learn to make pasta', category: 'Someday soon', kind: 'Experience', price: null, saved: 0, image: 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=900&q=85', note: 'A Sunday class, preferably with a long lunch after.', priority: 'Low', date: 'Added 1 month ago', purchased: false, url: '', tags: ['Learn something'] },
  { id: 'w5', title: 'A camera for everyday', category: 'The big ones', kind: 'Product', price: 1499, saved: 510, image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=85', note: 'Small enough to bring everywhere. Fujifilm X100VI.', priority: 'Medium', date: 'Added 1 month ago', purchased: false, url: '', tags: ['For later'] },
  { id: 'w6', title: 'A garden, even a tiny one', category: 'Someday soon', kind: 'Dream', price: null, saved: 0, image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=85', note: 'Somewhere to grow tomatoes and eat breakfast outside.', priority: 'Low', date: 'Added 2 months ago', purchased: false, url: '', tags: ['Someday'] },
]
const defaultForm = { title: '', category: 'For the home', kind: 'Product', price: '', saved: '', image: '', note: '', priority: 'Medium', url: '', tags: '' }
const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value)

export default function App() {
  const [wishes, setWishes] = useState<Wish[]>(() => {
    try { const data = localStorage.getItem('wishlist-items-v1'); return data ? JSON.parse(data) as Wish[] : initialWishes } catch { return initialWishes }
  })
  const [categories, setCategories] = useState<Category[]>(() => {
    try { const data = localStorage.getItem('wishlist-categories-v1'); return data ? JSON.parse(data) as Category[] : initialCategories } catch { return initialCategories }
  })
  const [activeCategory, setActiveCategory] = useState('Everything')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('Recently added')
  const [showPurchased, setShowPurchased] = useState(false)
  const [modal, setModal] = useState<'wish' | 'category' | null>(null)
  const [editing, setEditing] = useState<Wish | null>(null)
  const [form, setForm] = useState(defaultForm)
  const [categoryName, setCategoryName] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const [notice, setNotice] = useState('')

  const persist = (next: Wish[]) => { setWishes(next); localStorage.setItem('wishlist-items-v1', JSON.stringify(next)) }
  const filtered = useMemo(() => {
    let list = wishes.filter(w => showPurchased ? w.purchased : !w.purchased)
    if (activeCategory !== 'Everything') list = list.filter(w => w.category === activeCategory)
    const normalized = query.trim().toLowerCase()
    if (normalized) list = list.filter(w => [w.title, w.category, w.kind, w.note, ...w.tags].join(' ').toLowerCase().includes(normalized))
    if (sort === 'Price: low to high') list.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
    if (sort === 'Priority') list.sort((a, b) => ['High', 'Medium', 'Low'].indexOf(a.priority) - ['High', 'Medium', 'Low'].indexOf(b.priority))
    if (sort === 'Recently added') list.sort((a, b) => b.id.localeCompare(a.id))
    return list
  }, [wishes, activeCategory, query, sort, showPurchased])
  const totalSaved = wishes.filter(w => !w.purchased).reduce((sum, w) => sum + w.saved, 0)
  const fundedCount = wishes.filter(w => !w.purchased && w.price && w.saved >= w.price).length
  const goalTotal = wishes.filter(w => !w.purchased).reduce((sum, w) => sum + (w.price ?? 0), 0)

  const openNewWish = () => { setEditing(null); setForm({ ...defaultForm, category: categories.find(c => c.name !== 'Everything')?.name ?? 'For the home' }); setModal('wish') }
  const openEdit = (wish: Wish) => { setEditing(wish); setForm({ title: wish.title, category: wish.category, kind: wish.kind, price: wish.price?.toString() ?? '', saved: wish.saved.toString(), image: wish.image, note: wish.note, priority: wish.priority, url: wish.url, tags: wish.tags.join(', ') }); setModal('wish') }
  const saveWish = (event: FormEvent) => {
    event.preventDefault()
    const title = form.title.trim()
    if (!title) return
    const wish: Wish = {
      id: editing?.id ?? `w${Date.now()}`, title, category: form.category, kind: form.kind,
      price: form.price ? Math.max(0, Number(form.price)) : null, saved: form.saved ? Math.max(0, Number(form.saved)) : 0,
      image: form.image.trim() || 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=85',
      note: form.note.trim(), priority: form.priority, date: editing?.date ?? 'Added just now', purchased: editing?.purchased ?? false,
      url: form.url.trim(), tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
    }
    persist(editing ? wishes.map(w => w.id === editing.id ? wish : w) : [wish, ...wishes])
    setModal(null); setEditing(null); setNotice(editing ? 'Wish updated' : 'Added to your wishlist'); window.setTimeout(() => setNotice(''), 2600)
  }
  const saveCategory = (event: FormEvent) => {
    event.preventDefault(); const name = categoryName.trim()
    if (!name || categories.some(c => c.name.toLowerCase() === name.toLowerCase())) return
    setCategories([...categories, { name, icon: 'all', color: '#a1aa8a' }]); localStorage.setItem('wishlist-categories-v1', JSON.stringify([...categories, { name, icon: 'all', color: '#a1aa8a' }]))
    setActiveCategory(name); setCategoryName(''); setModal(null)
  }
  const markPurchased = (wish: Wish) => {
    persist(wishes.map(w => w.id === wish.id ? { ...w, purchased: !w.purchased } : w))
    setNotice(wish.purchased ? 'Moved back to your wishlist' : 'A little dream come true'); window.setTimeout(() => setNotice(''), 2600)
  }
  const removeWish = (wish: Wish) => { if (window.confirm(`Remove “${wish.title}” from your wishlist?`)) { persist(wishes.filter(w => w.id !== wish.id)); setModal(null); setNotice('Wish removed'); window.setTimeout(() => setNotice(''), 2600) } }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Heart size={19} strokeWidth={1.8} /></div><span>the wishlist<span className="brand-period">.</span></span><button className="mobile-close icon-button" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={18} /></button></div>
      <div className="side-caption">YOUR SPACE</div>
      <nav className="main-nav">
        <button className={`nav-link ${activeCategory === 'Everything' && !showPurchased ? 'active' : ''}`} onClick={() => { setActiveCategory('Everything'); setShowPurchased(false); setMobileNav(false) }}><Layers3 size={17} /><span>All wishes</span><span className="nav-count">{wishes.filter(w => !w.purchased).length}</span></button>
        <button className={`nav-link ${showPurchased ? 'active' : ''}`} onClick={() => { setShowPurchased(true); setActiveCategory('Everything'); setMobileNav(false) }}><Check size={17} /><span>Already mine</span><span className="nav-count">{wishes.filter(w => w.purchased).length}</span></button>
      </nav>
      <div className="side-section-head"><div className="side-caption">COLLECTIONS</div><button className="tiny-icon" onClick={() => setModal('category')} aria-label="Add a collection"><Plus size={16} /></button></div>
      <nav className="main-nav collection-nav">{categories.filter(c => c.name !== 'Everything').map(category => <button key={category.name} className={`nav-link ${activeCategory === category.name && !showPurchased ? 'active' : ''}`} onClick={() => { setActiveCategory(category.name); setShowPurchased(false); setMobileNav(false) }}><span className="category-dot" style={{ background: category.color }} /><span>{category.name}</span><span className="nav-count">{wishes.filter(w => w.category === category.name && !w.purchased).length}</span></button>)}</nav>
      <button className="new-collection" onClick={() => setModal('category')}><Plus size={15} /> Make a collection</button>
      <div className="sidebar-bottom"><div className="side-quote"><div className="quote-mark">“</div><p>Make a little room for the things that make you, you.</p><span>A NOTE TO SELF</span></div><button className="account-row" onClick={() => setNotice('Your account settings are coming soon')}><div className="avatar">M</div><div className="account-copy"><strong>Maya Parker</strong><span>Personal space</span></div><MoreHorizontal size={19} className="account-more" /></button></div>
    </aside>
    {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu icon-button" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={20} /></button><div className="breadcrumb"><span>Your space</span><span className="crumb-slash">/</span><strong>{showPurchased ? 'Already mine' : activeCategory}</strong></div><div className="top-actions"><div className="search-box"><Search size={16} /><input aria-label="Search wishes" value={query} onChange={e => setQuery(e.target.value)} placeholder="Find a wish..." /><kbd>⌘ K</kbd></div><button className="icon-button help-button" onClick={() => setNotice('Your wishes stay private and saved on this device.')} aria-label="Help"><CircleHelp size={18} /></button><button className="avatar top-avatar" onClick={() => setNotice('Hello, Maya!')}>M</button></div></header>
      <div className="content-wrap">
        <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" /> A PLACE FOR YOUR WHAT-IFS</div><h1>{showPurchased ? 'The things that came true.' : activeCategory === 'Everything' ? 'A life full of little wishes.' : activeCategory + '.'}</h1><p className="intro">{showPurchased ? 'Good things, remembered.' : 'Keep the things you hope for, all in one lovely place.'}</p></div><button className="primary-button" onClick={openNewWish}><Plus size={17} /> Add a wish</button></div>
        {!showPurchased && activeCategory === 'Everything' && !query && <section className="overview-card"><div className="overview-main"><div className="overview-icon"><Sparkles size={18} /></div><div><span className="overview-label">A SMALL STEP TOWARD SOMETHING</span><h2>Your next lovely thing is <em>closer than you think.</em></h2><p>You've set aside <strong>{money(totalSaved)}</strong> for the things on your list.</p></div></div><div className="overview-stats"><div className="stat"><strong>{wishes.filter(w => !w.purchased).length.toString().padStart(2, '0')}</strong><span>wishes kept</span></div><div className="stat stat-funded"><strong>{fundedCount.toString().padStart(2, '0')}</strong><span>ready when you are</span></div><div className="overview-progress" aria-label="Savings progress"><div className="progress-track"><span style={{ width: `${goalTotal ? Math.min(100, totalSaved / goalTotal * 100) : 0}%` }} /></div><small>{goalTotal ? `${Math.round(Math.min(100, totalSaved / goalTotal * 100))}% of your savings goals` : 'A little saved goes a long way'}</small></div></div><div className="overview-decoration"><span>✳</span></div></section>}
        <section className="list-section"><div className="section-heading"><div><h2>{showPurchased ? 'Already yours' : query ? 'Search results' : activeCategory === 'Everything' ? 'On your mind' : 'In this collection'}<span className="heading-count">{filtered.length}</span></h2><p>{showPurchased ? 'Every wish that found its way home.' : 'A few things worth looking forward to.'}</p></div><div className="list-tools"><label className="sort-control"><ArrowDownUp size={14} /><select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort wishes"><option>Recently added</option><option>Price: low to high</option><option>Priority</option></select><ChevronDown size={13} /></label><button className="filter-button" onClick={() => setSort(sort === 'Priority' ? 'Recently added' : 'Priority')}><ListFilter size={15} /><span>Sort</span></button></div></div>
          {filtered.length ? <div className="wish-grid">{filtered.map((wish, index) => <article className="wish-card" key={wish.id} style={{ animationDelay: `${index * 55}ms` }}><div className="card-image-wrap"><img className="card-image" src={wish.image} alt={wish.title} loading="lazy" onError={e => { e.currentTarget.src = 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=85' }} /><div className="image-topline"><span className="kind-pill">{wish.kind}</span><button className="card-menu" onClick={() => openEdit(wish)} aria-label={`Edit ${wish.title}`}><MoreHorizontal size={20} /></button></div>{wish.priority === 'High' && !wish.purchased && <div className="priority-tag"><span /> A favourite</div>}</div><div className="card-body"><div className="card-category"><span className="category-dot" style={{ background: categories.find(c => c.name === wish.category)?.color ?? '#a1aa8a' }} />{wish.category}</div><button className="card-title-button" onClick={() => openEdit(wish)}><h3>{wish.title}</h3></button>{wish.note && <p className="card-note">{wish.note}</p>}{wish.tags.length > 0 && <div className="tag-row">{wish.tags.slice(0, 2).map(tag => <span key={tag} className="tag-chip"><Tag size={10} />{tag}</span>)}</div>}
            {wish.price ? <div className="savings"><div className="savings-top"><span>{wish.saved >= wish.price ? <><Check size={13} /> Ready when you are</> : <>Saving toward it</>}</span><strong>{money(wish.saved)}<small> / {money(wish.price)}</small></strong></div><div className="progress-track"><span style={{ width: `${Math.min(100, wish.saved / wish.price * 100)}%` }} /></div><div className="savings-bottom"><span>{wish.saved >= wish.price ? 'You made it!' : `${Math.round(wish.saved / wish.price * 100)}% there`}</span><button onClick={() => { const amount = window.prompt('How much would you like to add to your savings?', '25'); if (amount !== null && Number(amount) > 0) persist(wishes.map(w => w.id === wish.id ? { ...w, saved: w.saved + Number(amount) } : w)) }}>+ Add savings</button></div></div> : <div className="no-price-row"><span><Bookmark size={13} /> Just a thought for now</span><button onClick={() => openEdit(wish)}>Add a budget</button></div>}
            <div className="card-footer"><span>{wish.date}</span><button className="got-it-button" onClick={() => markPurchased(wish)}>{wish.purchased ? <><ArrowRight size={13} /> Back to wishes</> : <><Check size={13} /> It's mine</>}</button></div></div></article>)}</div> : <div className="empty-state"><div className="empty-icon">{query ? <Search size={22} /> : <Heart size={23} />}</div><h3>{query ? 'Nothing found just yet.' : showPurchased ? 'Your first wish come true is waiting.' : 'A little space for a new wish.'}</h3><p>{query ? 'Try another search or browse all your wishes.' : 'Add anything you’re dreaming about — big, small, or somewhere in between.'}</p><button className="primary-button" onClick={query ? () => { setQuery(''); setActiveCategory('Everything') } : openNewWish}>{query ? 'Clear search' : <><Plus size={16} /> Add your first wish</>}</button></div>}
        </section>
        {!showPurchased && <div className="bottom-note"><span className="bottom-note-icon"><Heart size={14} /></span><span>Not everything needs a price tag. <button onClick={openNewWish}>Add a dream or an experience</button> just as it is.</span></div>}
        <footer className="page-footer"><span>Made for the things that matter to you.</span><span>Take your time. <span className="footer-star">✳</span></span></footer>
      </div>
    </main>

    {modal && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null) }}><div className={`modal ${modal === 'category' ? 'category-modal' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-head"><div><div className="modal-eyebrow">{modal === 'wish' ? editing ? 'A LITTLE EDIT' : 'SAVE IT FOR LATER' : 'MAKE IT YOURS'}</div><h2 id="modal-title">{modal === 'wish' ? editing ? 'Tweak your wish.' : 'What’s on your mind?' : 'A new collection.'}</h2><p>{modal === 'wish' ? 'A thing, a feeling, a far-off someday. It all belongs here.' : 'Give your wishes a place of their own.'}</p></div><button className="icon-button modal-close" onClick={() => setModal(null)} aria-label="Close"><X size={19} /></button></div>
      {modal === 'wish' ? <form className="wish-form" onSubmit={saveWish}><label className="field full-field"><span>Give it a name <b>*</b></span><input autoFocus required maxLength={80} placeholder="A little blue vase, a trip to the coast…" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></label><div className="form-row"><label className="field"><span>Collection</span><select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{categories.filter(c => c.name !== 'Everything').map(c => <option key={c.name}>{c.name}</option>)}</select></label><label className="field"><span>What kind of wish?</span><select value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value })}><option>Product</option><option>Experience</option><option>Dream</option><option>Milestone</option><option>Other</option></select></label></div><div className="form-row"><label className="field"><span>Price or goal <small>optional</small></span><div className="input-prefix"><span>$</span><input type="number" min="0" step="1" placeholder="0" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></div></label><label className="field"><span>Already saved <small>optional</small></span><div className="input-prefix"><span>$</span><input type="number" min="0" step="1" placeholder="0" value={form.saved} onChange={e => setForm({ ...form, saved: e.target.value })} /></div></label></div><label className="field full-field"><span>A note to remember <small>optional</small></span><textarea rows={2} maxLength={200} placeholder="What makes this one special?" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></label><div className="form-row"><label className="field"><span>Image <small>optional</small></span><input type="text" placeholder="Paste an image link" value={form.image.startsWith("data:") ? "Your image is ready" : form.image} onChange={e => setForm({ ...form, image: e.target.value })} /><label className="upload-link"><input type="file" accept="image/*" onChange={e => { const file = e.target.files?.[0]; if (!file) return; if (file.size > 1500000) { setNotice("Choose an image smaller than 1.5 MB"); window.setTimeout(() => setNotice(""), 2600); return } const reader = new FileReader(); reader.onload = () => setForm(current => ({ ...current, image: String(reader.result) })); reader.readAsDataURL(file) }} /><span><Plus size={12} /> Upload a picture</span></label></label><label className="field"><span>Priority</span><select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></label></div><div className="form-row"><label className="field"><span>Link <small>optional</small></span><input type="url" placeholder="Where to find it" value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} /></label><label className="field"><span>Tags <small>comma separated</small></span><input placeholder="Travel, for later…" value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} /></label></div><div className="form-actions">{editing && <button type="button" className="delete-button" onClick={() => removeWish(editing)}>Remove wish</button>}<button type="button" className="cancel-button" onClick={() => setModal(null)}>Cancel</button><button type="submit" className="primary-button"><Check size={15} /> {editing ? 'Save changes' : 'Keep this wish'}</button></div></form> : <form className="wish-form" onSubmit={saveCategory}><label className="field full-field"><span>Collection name <b>*</b></span><input autoFocus required maxLength={35} placeholder="The little luxuries, someday…" value={categoryName} onChange={e => setCategoryName(e.target.value)} /></label><div className="collection-preview"><div className="preview-dot" /><div><strong>{categoryName || 'Your new collection'}</strong><span>A place for wishes that belong together.</span></div><Layers3 size={18} /></div><div className="form-actions"><button type="button" className="cancel-button" onClick={() => setModal(null)}>Cancel</button><button type="submit" className="primary-button"><Plus size={15} /> Create collection</button></div></form>}</div></div>}
    {notice && <div className="toast"><span><Check size={15} /></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={14} /></button></div>}
  </div>
}
