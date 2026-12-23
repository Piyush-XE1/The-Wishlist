import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { motion } from 'motion/react'
import { ArrowUpRight, Bell, BellOff, Check, ImagePlus, Pencil, Plus, Share2, Trash2, Undo2 } from 'lucide-react'
import type { Category, Wish, WishForm } from '../core/model'
import { FALLBACK_IMAGE, KINDS, money, progressOf } from '../core/model'
import type { Reminder, Repeat } from '../core/settings'
import { nextOccurrence, toLocalInput } from '../core/settings'
import { Ring, spring } from './fx'
import { Sheet } from './Sheet'

/** Shrink an uploaded picture so it fits comfortably in local storage. */
export async function readImage(file: File): Promise<string> {
  const source = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file) })
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = source })
    const scale = Math.min(1, 1200 / Math.max(image.width, image.height))
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) })
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.82)
  } catch { return source }
}

const REPEATS: { value: Repeat; label: string }[] = [{ value: 'none', label: 'Once' }, { value: 'day', label: 'Daily' }, { value: 'week', label: 'Weekly' }, { value: 'month', label: 'Monthly' }]

type FormSheetProps = {
  open: boolean; editing: Wish | null; form: WishForm; setForm: (form: WishForm) => void; categories: Category[]
  reminder: Reminder | null; setReminder: (reminder: Reminder | null) => void
  onSubmit: (event: FormEvent) => void; onClose: () => void; onRemove: (wish: Wish) => void; onNotice: (message: string) => void
}

export function WishFormSheet({ open, editing, form, setForm, categories, reminder, setReminder, onSubmit, onClose, onRemove, onNotice }: FormSheetProps) {
  const set = (patch: Partial<WishForm>) => setForm({ ...form, ...patch })
  const setImageFile = async (file?: File) => {
    if (!file) return
    const image = await readImage(file)
    if (image.length > 2_000_000) { onNotice('Choose an image smaller than 1.5 MB.'); return }
    set({ image })
  }
  const preview = form.image || FALLBACK_IMAGE
  return <Sheet id="wish-form" open={open} onClose={onClose} wide kicker={editing ? 'Edit a wish' : 'Make a note of it'} title={editing ? 'Change the details.' : 'What are you wishing for?'} intro="Add as much or as little as you like.">
    <form className="form" onSubmit={onSubmit}>
      <div className="form-preview">
        <motion.img key={preview} src={preview} alt="" initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }} onError={event => { event.currentTarget.src = FALLBACK_IMAGE }} />
        <label className="upload-pill"><input type="file" accept="image/*" onChange={event => void setImageFile(event.target.files?.[0])} /><ImagePlus size={16} /> {form.image.startsWith('data:') ? 'Change picture' : 'Upload a picture'}</label>
      </div>
      <label className="field field-full"><span>Wish name <b>*</b></span><input autoFocus required maxLength={80} placeholder="A long weekend by the sea…" value={form.title} onChange={event => set({ title: event.target.value })} /></label>
      <div className="form-row">
        <label className="field"><span>Collection</span><select value={form.category} onChange={event => set({ category: event.target.value })}>{categories.map(category => <option key={category.name}>{category.name}</option>)}</select></label>
        <label className="field"><span>Type</span><select value={form.kind} onChange={event => set({ kind: event.target.value })}>{KINDS.map(kind => <option key={kind}>{kind}</option>)}</select></label>
      </div>
      <div className="form-row">
        <label className="field"><span>Price or goal <small>optional</small></span><div className="prefix"><i>$</i><input type="number" min="0" inputMode="decimal" placeholder="0" value={form.price} onChange={event => set({ price: event.target.value })} /></div></label>
        <label className="field"><span>Already saved <small>optional</small></span><div className="prefix"><i>$</i><input type="number" min="0" inputMode="decimal" placeholder="0" value={form.saved} onChange={event => set({ saved: event.target.value })} /></div></label>
      </div>
      <label className="field field-full"><span>A note for later</span><textarea rows={2} maxLength={200} placeholder="Why does this one stay with you?" value={form.note} onChange={event => set({ note: event.target.value })} /></label>
      <div className="form-row">
        <label className="field"><span>Picture link <small>optional</small></span><input type="text" placeholder="Paste an image link" value={form.image.startsWith('data:') ? 'Your picture is ready' : form.image} onChange={event => set({ image: event.target.value })} /></label>
        <div className="field"><span>Priority</span><div className="segmented">{['Low', 'Medium', 'High'].map(level => <button type="button" key={level} className={form.priority === level ? 'on' : ''} onClick={() => set({ priority: level })}>{form.priority === level && <motion.i layoutId="priority-pill" transition={spring} />}<span>{level === 'High' ? '✦ High' : level}</span></button>)}</div></div>
      </div>
      <div className="form-row">
        <label className="field"><span>Link <small>optional</small></span><input type="url" placeholder="https://…" value={form.url} onChange={event => set({ url: event.target.value })} /></label>
        <label className="field"><span>Tags <small>separate with commas</small></span><input placeholder="Travel, with Sam…" value={form.tags} onChange={event => set({ tags: event.target.value })} /></label>
      </div>
      <ReminderField reminder={reminder} setReminder={setReminder} />
      <div className="form-actions">
        {editing && <button type="button" className="button-danger" onClick={() => onRemove(editing)}><Trash2 size={16} /> Remove wish</button>}
        <button type="button" className="button-ghost" onClick={onClose}>Cancel</button>
        <button className="button-glow" type="submit">{editing ? 'Save changes' : 'Save this wish'} <ArrowUpRight size={17} /></button>
      </div>
    </form>
  </Sheet>
}

function ReminderField({ reminder, setReminder }: { reminder: Reminder | null; setReminder: (reminder: Reminder | null) => void }) {
  const defaultAt = () => { const at = new Date(Date.now() + 86_400_000); at.setHours(19, 0, 0, 0); return toLocalInput(at) }
  return <div className={`reminder-box ${reminder ? 'reminder-on' : ''}`}>
    <button type="button" className="reminder-toggle" onClick={() => setReminder(reminder ? null : { at: new Date(defaultAt()).toISOString(), repeat: 'week' })}>
      <span className="reminder-icon">{reminder ? <Bell size={18} /> : <BellOff size={18} />}</span>
      <span><b>Remind me about this</b><small>{reminder ? 'A nudge with quick “add savings” buttons.' : 'Get a gentle notification when it matters.'}</small></span>
      <span className={`switch ${reminder ? 'switch-on' : ''}`}><i /></span>
    </button>
    {reminder && <motion.div className="reminder-fields" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} transition={spring}>
      <label className="field"><span>Starting</span><input type="datetime-local" value={toLocalInput(new Date(reminder.at))} onChange={event => event.target.value && setReminder({ ...reminder, at: new Date(event.target.value).toISOString() })} /></label>
      <div className="field"><span>Repeat</span><div className="segmented">{REPEATS.map(option => <button type="button" key={option.value} className={reminder.repeat === option.value ? 'on' : ''} onClick={() => setReminder({ ...reminder, repeat: option.value })}>{reminder.repeat === option.value && <motion.i layoutId="repeat-pill" transition={spring} />}<span>{option.label}</span></button>)}</div></div>
    </motion.div>}
  </div>
}

type DetailProps = { wish: Wish | null; category?: Category; reminder: Reminder | null; onClose: () => void; onEdit: (wish: Wish) => void; onSave: (wish: Wish) => void; onToggle: (wish: Wish, from: Element) => void; onShare: (wish: Wish) => void; onRemove: (wish: Wish) => void }

export function WishDetailSheet({ wish, category, reminder, onClose, onEdit, onSave, onToggle, onShare, onRemove }: DetailProps) {
  const [last, setLast] = useState<Wish | null>(wish)
  useEffect(() => { if (wish) setLast(wish) }, [wish])
  const shown = wish ?? last
  const next = reminder ? nextOccurrence(reminder) : null
  return <Sheet id="wish-detail" open={!!wish} onClose={onClose} kicker={shown?.kind} title={shown?.title ?? ''} intro={shown?.note}
    hero={shown && <div className="detail-hero"><motion.img src={shown.image || FALLBACK_IMAGE} alt="" initial={{ scale: 1.2 }} animate={{ scale: 1 }} transition={{ duration: 1.2 }} onError={event => { event.currentTarget.src = FALLBACK_IMAGE }} /><span className="detail-shade" />{shown.purchased && <span className="card-granted-stamp">Wish granted</span>}</div>}>
    {shown && <div className="detail">
      <div className="detail-meta"><span><i style={{ background: category?.color }} />{shown.category}</span><span>{shown.priority} priority</span><span>Added {shown.date.toLowerCase()}</span></div>
      {shown.tags.length > 0 && <div className="tag-row">{shown.tags.map(tag => <span key={tag}>#{tag}</span>)}</div>}
      {shown.price !== null ? <div className="detail-fund">
        <Ring id="detail" percent={progressOf(shown)} size={132} stroke={11}><b>{Math.round(progressOf(shown))}%</b><small>saved</small></Ring>
        <div><strong>{money(shown.saved)}</strong><span>of {money(shown.price)}</span><p>{shown.saved >= shown.price ? 'Fully funded. All yours, if you want it.' : `${money(shown.price - shown.saved)} to go.`}</p>
          {!shown.purchased && <button className="button-soft" onClick={() => onSave(shown)}><Plus size={16} /> Add savings</button>}</div>
      </div> : <div className="thought thought-large"><span>A wish without a price tag — some things are priceless.</span><button onClick={() => onEdit(shown)}>Add a goal</button></div>}
      <div className={`detail-reminder ${next ? 'on' : ''}`}><Bell size={16} />{next ? <>Next reminder {next.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}{reminder?.repeat !== 'none' && <> · repeats {reminder?.repeat === 'day' ? 'daily' : `${reminder?.repeat}ly`}</>}</> : <>No reminder. <button onClick={() => onEdit(shown)}>Set one</button></>}</div>
      <div className="detail-actions">
        <button className={shown.purchased ? 'button-ghost' : 'button-glow'} onClick={event => onToggle(shown, event.currentTarget)}>{shown.purchased ? <><Undo2 size={16} /> Back on my list</> : <><Check size={16} /> It’s mine</>}</button>
        <button className="button-ghost" onClick={() => onEdit(shown)}><Pencil size={16} /> Edit</button>
        <button className="button-ghost" onClick={() => onShare(shown)}><Share2 size={16} /> Share</button>
        {shown.url && <a className="button-ghost" href={shown.url} target="_blank" rel="noreferrer">See the link <ArrowUpRight size={15} /></a>}
        <button className="button-danger icon-only" onClick={() => onRemove(shown)} aria-label="Remove wish"><Trash2 size={16} /></button>
      </div>
    </div>}
  </Sheet>
}

export function SavingsSheet({ wish, onClose, onAdd }: { wish: Wish | null; onClose: () => void; onAdd: (wish: Wish, amount: number, from: Element) => void }) {
  const [amount, setAmount] = useState('25')
  useEffect(() => { if (wish) setAmount('25') }, [wish])
  const remaining = wish?.price ? Math.max(0, wish.price - wish.saved) : 0
  const chips = [10, 25, 50, 100].filter(value => !remaining || value <= remaining * 1.5)
  return <Sheet id="savings" open={!!wish} onClose={onClose} kicker="Put a little aside" title={<>Add savings to <em className="accent-text">{wish?.title}</em></>} intro={wish?.price ? `${money(wish.saved)} saved · ${money(remaining)} to go` : undefined}>
    {wish && <form className="form" onSubmit={event => { event.preventDefault(); onAdd(wish, Number(amount), (event.nativeEvent as SubmitEvent).submitter ?? event.currentTarget) }}>
      <div className="amount-input"><i>$</i><input autoFocus type="number" min="1" inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} aria-label="Amount to add" /></div>
      <div className="amount-chips">{chips.map(value => <button type="button" key={value} className={Number(amount) === value ? 'on' : ''} onClick={() => setAmount(String(value))}>+{money(value)}</button>)}{remaining > 0 && <button type="button" className={Number(amount) === remaining ? 'on' : ''} onClick={() => setAmount(String(remaining))}>The rest · {money(remaining)}</button>}</div>
      <div className="form-actions"><button type="button" className="button-ghost" onClick={onClose}>Cancel</button><button className="button-glow" type="submit" disabled={!(Number(amount) > 0)}>Add {Number(amount) > 0 ? money(Number(amount)) : ''} <ArrowUpRight size={17} /></button></div>
    </form>}
  </Sheet>
}

export function CollectionSheet({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (name: string) => boolean }) {
  const [name, setName] = useState('')
  return <Sheet id="collection" open={open} onClose={onClose} kicker="Your collections" title="A new collection." intro="Give a group of wishes a place of its own.">
    <form className="form" onSubmit={event => { event.preventDefault(); if (onCreate(name)) setName('') }}>
      <label className="field field-full"><span>Collection name <b>*</b></span><input autoFocus required maxLength={35} placeholder="For the little luxuries…" value={name} onChange={event => setName(event.target.value)} /></label>
      <div className="form-actions"><button type="button" className="button-ghost" onClick={onClose}>Cancel</button><button className="button-glow" type="submit">Create collection <Plus size={17} /></button></div>
    </form>
  </Sheet>
}

export function ConfirmSheet({ wish, onClose, onConfirm }: { wish: Wish | null; onClose: () => void; onConfirm: (wish: Wish) => void }) {
  return <Sheet id="confirm" open={!!wish} onClose={onClose} kicker="Are you sure?" title={<>Remove “{wish?.title}” from your wish book?</>} intro="You can always add it again later.">
    <div className="form-actions"><button className="button-ghost" autoFocus onClick={onClose}>Keep it</button><button className="button-danger" onClick={() => wish && onConfirm(wish)}><Trash2 size={16} /> Remove wish</button></div>
  </Sheet>
}
