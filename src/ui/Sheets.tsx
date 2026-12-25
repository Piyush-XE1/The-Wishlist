import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, MutableRefObject } from 'react'
import { ChevronDown, ExternalLink, ImagePlus, Link2, Pencil, Plus, Share2, Trash2, X } from 'lucide-react'
import { CATEGORY_COLORS, KINDS, PRIORITIES, addedLabel, createdTime, currencySymbol, isFunded, money, parseAmount, progressOf, quickAmounts } from '../core/model'
import type { Category, Wish, WishForm } from '../core/model'
import { nextOccurrence, toLocalInput } from '../core/settings'
import type { Repeat, Reminder } from '../core/settings'
import type { Deposit } from '../core/useWishlist'
import { Halo, Photo, Ruler, Sheet, Stamp, filmDate, shortDate } from './kit'

export const PRIORITY_LABEL: Record<string, string> = { High: 'Really want', Medium: 'Want', Low: 'Someday' }
const REPEATS: { value: Repeat; label: string }[] = [{ value: 'none', label: 'Once' }, { value: 'day', label: 'Daily' }, { value: 'week', label: 'Weekly' }, { value: 'month', label: 'Monthly' }]
const repeatText = (repeat: Repeat) => ({ none: '', day: ', every day', week: ', every week', month: ', every month' })[repeat]
export const reminderText = (reminder: Reminder) => {
  const next = nextOccurrence(reminder)
  return next ? `${next.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}${repeatText(reminder.repeat)}` : 'Passed'
}

/** Shrink a chosen photo so it fits comfortably in storage (and in widgets). */
async function readImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()
    const scale = Math.min(1, 1000 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.8)
  } finally {
    URL.revokeObjectURL(url)
  }
}

function MoneyField({ label, value, onChange, hint, name }: { label: string; value: string; onChange: (value: string) => void; hint?: string; name: string }) {
  const sym = currencySymbol()
  return <label className="field"><span className="label">{label}</span>
    <span className="money-input" style={{ '--sym-w': `${sym.length}ch` } as CSSProperties}>
      <span className="sym">{sym}</span>
      <input className="input" name={name} inputMode="decimal" autoComplete="off" placeholder="0" value={value} onChange={event => onChange(event.target.value.replace(/[^\d.,]/g, ''))} />
    </span>
    {hint && <span className="hint">{hint}</span>}
  </label>
}

// ---------- add / edit ----------
type FormProps = {
  open: boolean; editing: Wish | null; initial: WishForm; categories: Category[]; reminder: Reminder | null
  onSubmit: (form: WishForm, reminder: Reminder | null) => void
  onClose: () => void; onDelete: (wish: Wish) => void; onNotice: (message: string) => void
  onCreateCollection: (name: string) => string | null
  /** Filled in by the sheet: returns false (and asks first) when closing would lose changes. */
  guard?: MutableRefObject<(() => boolean) | null>
}
const sameForm = (a: WishForm, b: WishForm) => (Object.keys(a) as (keyof WishForm)[]).every(key => a[key] === b[key])

export function WishFormSheet({ open, editing, initial, categories, reminder: initialReminder, onSubmit, onClose, onDelete, onNotice, onCreateCollection, guard }: FormProps) {
  const [form, setForm] = useState(initial)
  const [reminder, setReminder] = useState<Reminder | null>(initialReminder)
  const [linkMode, setLinkMode] = useState(false)
  const [newCollection, setNewCollection] = useState<string | null>(null)
  const [details, setDetails] = useState(false)
  const [discard, setDiscard] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!open) return
    setForm(initial); setReminder(initialReminder); setLinkMode(false); setNewCollection(null); setError(''); setDiscard(false)
    setDetails(!!(initial.note || initial.url || initial.tags || initialReminder))
    // On a fresh, empty wish, bring up the keyboard once the sheet has settled.
    if (!initial.title) { const timer = window.setTimeout(() => titleRef.current?.focus(), 380); return () => window.clearTimeout(timer) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const dirty = open && (!sameForm(form, initial) || JSON.stringify(reminder) !== JSON.stringify(initialReminder))
  const requestClose = () => { if (dirty && !discard) { setDiscard(true); return false } return true }
  if (guard) guard.current = open ? requestClose : null
  const close = () => { if (requestClose()) onClose() }

  const set = <K extends keyof WishForm>(key: K, value: WishForm[K]) => { setForm(current => ({ ...current, [key]: value })); setDiscard(false) }
  const price = parseAmount(form.price)
  const saved = parseAmount(form.saved) ?? 0
  const progress = price ? Math.min(100, saved / price * 100) : 0
  const color = categories.find(category => category.name === form.category)?.color

  const pick = async (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) { onNotice('That file is not a picture.'); return }
    setBusy(true)
    try { set('image', await readImage(file)) } catch { onNotice('That picture could not be opened. Try a JPEG or PNG.') } finally { setBusy(false) }
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!form.title.trim()) { setError('Give your wish a name.'); titleRef.current?.focus(); return }
    if (form.price && price === null) { setError('The price should be a number.'); return }
    onSubmit(form, reminder)
  }
  const addCollection = () => {
    if (newCollection === null) return
    const created = onCreateCollection(newCollection)
    if (created) { set('category', created); setNewCollection(null) } else onNotice(newCollection.trim() ? 'You already have a collection with that name.' : 'Give the collection a name.')
  }
  const moneyHint = !form.price ? 'No price: a someday wish.' : price && saved >= price ? 'Fully saved. Ready when you are.' : price ? `${money(price - saved)} to go` : ''

  return <Sheet open={open} onClose={close} full kicker={editing ? 'Edit wish' : 'New wish'} title={editing ? editing.title : 'What are you wishing for?'}
    footer={discard ? <div className="discard" role="alert">
      <span>Discard {editing ? 'your changes' : 'this wish'}?</span>
      <button type="button" className="btn" onClick={() => setDiscard(false)}>Keep editing</button>
      <button type="button" className="btn btn-danger" onClick={onClose}>Discard</button>
    </div> : <>
      {editing && <button type="button" className="btn btn-ghost" style={{ flex: 'none' }} onClick={() => onDelete(editing)} aria-label="Delete this wish"><Trash2 size={18} /></button>}
      <button type="submit" form="wish-form" className="btn btn-sun" disabled={busy}>{editing ? 'Save changes' : 'Add to my list'}</button>
    </>}>
    <form id="wish-form" className="board" onSubmit={submit} noValidate>
      {/* The wish as it will look: a frame that fills in as you type. */}
      <div className="board-frame" style={{ '--c': color } as CSSProperties}>
        <Photo wish={{ image: form.image, title: form.title || '?', kind: form.kind }} color={color} />
        {price ? <Halo value={progress} /> : null}
        <span className="board-frame-title">{form.title.trim() || 'Your wish'}</span>
        <span className="imprint">{filmDate()} · {form.category.toUpperCase()}</span>
        <div className="board-frame-actions">
          <label className="frame-btn"><ImagePlus size={16} /> {busy ? 'Reading…' : form.image ? 'Change' : 'Add photo'}
            <input type="file" accept="image/*" aria-label={form.image ? 'Change photo' : 'Choose photo'} onChange={event => { void pick(event.target.files?.[0]); event.target.value = '' }} /></label>
          <button type="button" className="frame-btn" onClick={() => setLinkMode(value => !value)} aria-label="Use a picture link"><Link2 size={16} /></button>
          {form.image && <button type="button" className="frame-btn" onClick={() => set('image', '')} aria-label="Remove photo"><X size={16} /></button>}
        </div>
      </div>
      {linkMode && <input className="input" type="url" inputMode="url" aria-label="Picture link" placeholder="https://… picture address" value={form.image.startsWith('data:') || form.image.startsWith('photo:') ? '' : form.image} onChange={event => set('image', event.target.value)} />}

      <label className="field board-name"><span className="label">Name</span>
        <input ref={titleRef} className="input big" name="title" placeholder="A proper reading chair" value={form.title} maxLength={120} enterKeyHint="next" autoComplete="off" onChange={event => { set('title', event.target.value); setError('') }} />
        {error && <span className="error" role="alert">{error}</span>}
      </label>

      <div className="board-money">
        <div className="row2">
          <MoneyField name="price" label="Price" value={form.price} onChange={value => set('price', value)} />
          <MoneyField name="saved" label="Already saved" value={form.saved} onChange={value => set('saved', value)} />
        </div>
        <Ruler value={progress} label="Saved so far" />
        <span className="hint num">{moneyHint}</span>
      </div>

      <div className="field"><span className="label">Collection</span>
        <div className="chips">
          {categories.map(category => <button type="button" key={category.name} className={`chip ${form.category === category.name ? 'on' : ''}`} style={{ '--c': category.color } as CSSProperties} onClick={() => set('category', category.name)}><span className="swatch" />{category.name}</button>)}
          {newCollection === null && <button type="button" className="chip" onClick={() => setNewCollection('')}><Plus size={14} style={{ verticalAlign: -2 }} /> New</button>}
        </div>
        {newCollection !== null && <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
          <input className="input" autoFocus placeholder="Collection name" value={newCollection} onChange={event => setNewCollection(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addCollection() } }} />
          <button type="button" className="btn" onClick={addCollection}>Add</button>
        </div>}
      </div>

      <div className="field"><span className="label">How much do you want it?</span>
        <div className="seg want">{[...PRIORITIES].reverse().map((priority, index) => <button type="button" key={priority} className={form.priority === priority ? 'on' : ''} onClick={() => set('priority', priority)}>
          <span className="suns" aria-hidden="true">{'●'.repeat(index + 1)}</span>{PRIORITY_LABEL[priority]}</button>)}</div>
      </div>

      <div className="field"><span className="label">What kind of wish</span>
        <div className="chips">{KINDS.map(kind => <button type="button" key={kind} className={`chip ${form.kind === kind ? 'on' : ''}`} onClick={() => set('kind', kind)}>{kind}</button>)}</div>
      </div>

      <button type="button" className={`details-toggle ${details ? 'open' : ''}`} aria-expanded={details} onClick={() => setDetails(value => !value)}>
        <span><b>Details</b><small>{[form.note && 'note', form.url && 'link', form.tags && 'tags', reminder && 'reminder'].filter(Boolean).join(', ') || 'Note, shop link, tags and a reminder'}</small></span>
        <ChevronDown size={18} />
      </button>
      {details && <div className="details">
        <label className="field"><span className="label">Note</span>
          <textarea className="textarea" placeholder="Why you want it, the colour, the size…" value={form.note} maxLength={600} onChange={event => set('note', event.target.value)} />
        </label>
        <label className="field"><span className="label">Shop link</span>
          <input className="input" type="url" inputMode="url" placeholder="https://" value={form.url} onChange={event => set('url', event.target.value)} />
        </label>
        <label className="field"><span className="label">Tags</span>
          <input className="input" placeholder="Design, For later" value={form.tags} onChange={event => set('tags', event.target.value)} />
          <span className="hint">Separate tags with commas.</span>
        </label>
        <div className="field"><span className="label">Reminder</span>
          <div className="toggle-row" style={{ paddingTop: 4 }}>
            <div><b>Remind me about this</b><small>{reminder ? reminderText(reminder) : 'A nudge to put a little aside.'}</small></div>
            <button type="button" role="switch" aria-checked={!!reminder} aria-label="Remind me about this" className="switch"
              onClick={() => { setDiscard(false); setReminder(reminder ? null : { at: (() => { const at = new Date(); at.setDate(at.getDate() + 1); at.setHours(19, 0, 0, 0); return at.toISOString() })(), repeat: 'week' }) }} />
          </div>
          {reminder && <div style={{ display: 'grid', gap: 10 }}>
            <input className="input" type="datetime-local" aria-label="Reminder time" value={toLocalInput(new Date(reminder.at))} onChange={event => { const at = new Date(event.target.value); if (!Number.isNaN(at.getTime())) setReminder({ ...reminder, at: at.toISOString() }) }} />
            <div className="seg">{REPEATS.map(repeat => <button type="button" key={repeat.value} className={reminder.repeat === repeat.value ? 'on' : ''} onClick={() => setReminder({ ...reminder, repeat: repeat.value })}>{repeat.label}</button>)}</div>
          </div>}
        </div>
      </div>}
    </form>
  </Sheet>
}

// ---------- one wish ----------
type DetailProps = {
  wish: Wish | null; color?: string; number?: string; reminder: Reminder | null; deposits: Deposit[]; justGot: boolean
  onClose: () => void; onEdit: (wish: Wish) => void; onSave: (wish: Wish) => void; onToggle: (wish: Wish) => void
  onShare: (wish: Wish) => void; onDelete: (wish: Wish) => void; onUndoDeposit: (wish: Wish, deposit: Deposit) => void
}
export function WishDetailSheet({ wish, color, number, reminder, deposits, justGot, onClose, onEdit, onSave, onToggle, onShare, onDelete, onUndoDeposit }: DetailProps) {
  // Keep showing the last wish while the sheet slides away.
  const last = useRef<Wish | null>(null)
  if (wish) last.current = wish
  const shown = wish ?? last.current
  const priced = shown?.price !== null && shown?.price !== undefined
  return <Sheet open={!!wish} onClose={onClose} full kicker={shown ? `No. ${number} · ${shown.category}` : ''} title={shown?.title ?? ''}>
    {shown && <>
      <div className="detail-photo" style={{ '--c': color } as CSSProperties}>
        <Photo wish={shown} color={color} eager />
        {!shown.purchased && !isFunded(shown) && <span className="imprint">{filmDate(createdTime(shown) || Date.now())} · No.{number}</span>}
        {priced && !shown.purchased && !isFunded(shown) && <Halo value={progressOf(shown)} />}
        {shown.purchased && <Stamp big fresh={justGot} sub={filmDate()}>Got it</Stamp>}
        {!shown.purchased && isFunded(shown) && <span className="ready-band">Fully saved · ready when you are</span>}
      </div>
      {shown.note && <p className="detail-note">{shown.note}</p>}
      {priced && <div style={{ marginTop: 18 }}>
        <div className="detail-money num"><span><b>{money(shown.saved)}</b> gathered of {money(shown.price!)}</span><span className="date">{Math.round(progressOf(shown))}%</span></div>
        <Ruler value={progressOf(shown)} big label="Saved so far" />
      </div>}
      <div className="facts">
        {priced && <div className="fact"><span>Still to go</span><i /><span>{money(Math.max(0, shown.price! - shown.saved))}</span></div>}
        <div className="fact"><span>Kind</span><i /><span>{shown.kind}</span></div>
        <div className="fact"><span>Wanted</span><i /><span>{PRIORITY_LABEL[shown.priority] ?? shown.priority}</span></div>
        <div className="fact"><span>Added</span><i /><span>{addedLabel(shown)}</span></div>
        {reminder && !shown.purchased && <div className="fact"><span>Reminder</span><i /><span>{reminderText(reminder)}</span></div>}
        {shown.url && <div className="fact"><span>Link</span><i /><span><a href={shown.url} target="_blank" rel="noreferrer">{(() => { try { return new URL(shown.url).hostname.replace(/^www\./, '') } catch { return shown.url } })()} <ExternalLink size={12} style={{ verticalAlign: -1 }} /></a></span></div>}
      </div>
      {!!shown.tags.length && <div className="tags">{shown.tags.map(tag => <span key={tag}>{tag}</span>)}</div>}

      <div className="detail-actions">
        {priced && !shown.purchased && !isFunded(shown) && <button className="btn btn-sun btn-wide" onClick={() => onSave(shown)}><Plus size={17} /> Put money aside</button>}
        <button className={`btn ${shown.purchased ? '' : isFunded(shown) || !priced ? 'btn-red btn-wide' : 'btn-wide'}`} onClick={() => onToggle(shown)}>{shown.purchased ? 'Move back to wanted' : 'I got it'}</button>
        <button className="btn" onClick={() => onEdit(shown)}><Pencil size={16} /> Edit</button>
        <button className="btn" onClick={() => onShare(shown)}><Share2 size={16} /> Share</button>
        <button className="btn btn-ghost btn-wide" onClick={() => onDelete(shown)}><Trash2 size={16} /> Delete</button>
      </div>

      {priced && <div className="receipt" aria-label="Money put aside">
        <div className="receipt-head">Put aside · light log</div>
        {deposits.length ? [...deposits].reverse().slice(0, 30).map(deposit => <div key={deposit.at} className="receipt-line">
          <span>{shortDate(deposit.at)}</span><i /><span>+{money(deposit.amount)}</span>
          <button onClick={() => onUndoDeposit(shown, deposit)} aria-label={`Take back ${money(deposit.amount)} from ${shortDate(deposit.at)}`}><X size={14} /></button>
        </div>) : <div className="receipt-empty">Nothing put aside through the app yet.</div>}
        <div className="receipt-total"><span>Total</span><span>{money(shown.saved)}</span></div>
      </div>}
    </>}
  </Sheet>
}

// ---------- put money aside ----------
export function SavingsSheet({ wish, onClose, onAdd }: { wish: Wish | null; onClose: () => void; onAdd: (wish: Wish, amount: number) => void }) {
  const [value, setValue] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const last = useRef<Wish | null>(null)
  if (wish) last.current = wish
  const shown = wish ?? last.current
  useEffect(() => {
    if (!wish) return
    setValue('')
    const timer = window.setTimeout(() => input.current?.focus(), 340)
    return () => window.clearTimeout(timer)
  }, [wish?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const amount = parseAmount(value) ?? 0
  const rest = shown?.price ? Math.max(0, shown.price - shown.saved) : 0
  const quick = useMemo(() => quickAmounts(), [])
  const after = shown ? shown.saved + amount : 0
  const submit = (event?: FormEvent) => { event?.preventDefault(); if (shown && amount > 0) onAdd(shown, amount) }
  return <Sheet open={!!wish} onClose={onClose} kicker="Deposit slip" title={shown ? `Put aside for ${shown.title}` : ''}
    footer={<button type="submit" form="slip" className="btn btn-red" disabled={!(amount > 0)}>{amount > 0 ? `Put ${money(amount)} aside` : 'Enter an amount'}</button>}>
    {shown && <form id="slip" onSubmit={submit}>
      <label className="slip-amount"><span className="sym">{currencySymbol()}</span>
        <input ref={input} inputMode="decimal" enterKeyHint="done" placeholder="0" aria-label="Amount" size={Math.max(1, value.length)} value={value} onChange={event => setValue(event.target.value.replace(/[^\d.,]/g, ''))} />
      </label>
      <div className="slip-quick">
        {quick.slice(0, rest && rest < quick[3] ? 3 : 4).map(step => <button type="button" key={step} onClick={() => setValue(String((parseAmount(value) ?? 0) + step))}>+{money(step)}</button>)}
        {rest > 0 && rest < quick[3] && <button type="button" onClick={() => setValue(String(rest))}>The rest</button>}
      </div>
      {shown.price && <div className="slip-preview">
        <div className="money-line"><span>{money(after)} of {money(shown.price)}</span><span>{Math.min(100, Math.round(after / shown.price * 100))}%</span></div>
        <Ruler value={Math.min(100, after / shown.price * 100)} big label="After this" />
        {rest > 0 && <p className="hint" style={{ marginTop: 10 }}>{amount >= rest ? 'That covers it. Fully saved.' : `${money(Math.max(0, rest - amount))} to go after this.`}</p>}
      </div>}
    </form>}
  </Sheet>
}

// ---------- collections ----------
type CollectionProps = {
  open: boolean; editing: Category | null; categories: Category[]; count: number
  onClose: () => void
  onCreate: (name: string) => boolean
  onRename: (from: string, to: string, color: string) => boolean
  onRemove: (name: string, moveTo: string) => void
}
export function CollectionSheet({ open, editing, categories, count, onClose, onCreate, onRename, onRemove }: CollectionProps) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(CATEGORY_COLORS[0])
  const [moveTo, setMoveTo] = useState('')
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (!open) return
    setName(editing?.name ?? ''); setColor(editing?.color ?? CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length]); setError(''); setConfirming(false)
    setMoveTo(categories.find(category => category.name !== editing?.name)?.name ?? '')
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) { setError('Give the collection a name.'); return }
    const ok = editing ? onRename(editing.name, name, color) : onCreate(name)
    if (!ok) setError('You already have a collection with that name.')
  }
  const others = categories.filter(category => category.name !== editing?.name)
  return <Sheet open={open} onClose={onClose} kicker={editing ? 'Collection' : 'New collection'} title={editing ? editing.name : 'Name a collection'}
    footer={<button type="submit" form="collection" className="btn btn-red">{editing ? 'Save' : 'Create'}</button>}>
    <form id="collection" onSubmit={submit}>
      <label className="field"><span className="label">Name</span>
        <input className="input big" autoFocus={!editing} value={name} maxLength={40} placeholder="Birthday ideas" onChange={event => { setName(event.target.value); setError('') }} />
        {error && <span className="error" role="alert">{error}</span>}
      </label>
      {editing && <div className="field"><span className="label">Colour</span>
        <div className="chips">{CATEGORY_COLORS.map(option => <button type="button" key={option} className={`chip ${color === option ? 'on' : ''}`} aria-label={`Colour ${option}`} onClick={() => setColor(option)}><span className="swatch" style={{ '--c': option, margin: 0 } as CSSProperties} /></button>)}</div>
      </div>}
    </form>
    {editing && others.length > 0 && <div className="section" style={{ marginTop: 8 }}>
      <span className="label">Delete</span>
      {!confirming ? <button className="list-btn" onClick={() => setConfirming(true)}><Trash2 size={18} /><div><b>Delete this collection</b><small>{count ? `Its ${count} ${count === 1 ? 'wish moves' : 'wishes move'} to another collection.` : 'It is empty.'}</small></div></button>
        : <div style={{ display: 'grid', gap: 10, paddingTop: 10 }}>
          {count > 0 && <label className="field" style={{ marginBottom: 0 }}><span className="label">Move its wishes to</span>
            <select className="select" value={moveTo} onChange={event => setMoveTo(event.target.value)}>{others.map(category => <option key={category.name}>{category.name}</option>)}</select></label>}
          <div style={{ display: 'flex', gap: 8 }}><button className="btn" style={{ flex: 1 }} onClick={() => setConfirming(false)}>Keep it</button><button className="btn btn-danger" style={{ flex: 1 }} onClick={() => onRemove(editing.name, moveTo)}>Delete</button></div>
        </div>}
    </div>}
  </Sheet>
}

// ---------- confirm ----------
export function ConfirmSheet({ wish, onClose, onConfirm }: { wish: Wish | null; onClose: () => void; onConfirm: (wish: Wish) => void }) {
  const last = useRef<Wish | null>(null)
  if (wish) last.current = wish
  const shown = wish ?? last.current
  return <Sheet open={!!wish} onClose={onClose} kicker="Delete" title={`Delete ${shown?.title ?? 'this wish'}?`}
    footer={<><button className="btn" onClick={onClose}>Keep it</button><button className="btn btn-danger" onClick={() => shown && onConfirm(shown)}><Trash2 size={16} /> Delete</button></>}>
    <p style={{ margin: 0, color: 'var(--ink-2)' }}>It comes off your list{shown?.saved ? `, along with the ${money(shown.saved)} you noted as saved` : ''}. You can undo this for a few seconds.</p>
  </Sheet>
}

