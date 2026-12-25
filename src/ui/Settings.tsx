import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { AlarmClock, ArrowRight, BellRing, Download, ExternalLink, FileUp, Link2, Settings2, Smartphone, Upload } from 'lucide-react'
import { CURRENCIES, guessCurrency } from '../core/model'
import type { Settings, Theme } from '../core/settings'
import { WEEKDAYS } from '../core/settings'
import type { WidgetKind } from '../native/bridge'
import { APK_URL, RELEASES_URL } from '../native/links'
import { Sheet, Switch, filmDate } from './kit'
import { lightNow } from './Masthead'

const currencyName = (code: string) => {
  try { return new Intl.DisplayNames(undefined, { type: 'currency' }).of(code) ?? code } catch { return code }
}
const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
const hourLabel = (hour: number) => new Date(2026, 0, 1, hour).toLocaleTimeString(undefined, { hour: 'numeric' })

function Row({ title, detail, children }: { title: string; detail?: ReactNode; children: ReactNode }) {
  return <div className="toggle-row"><div><b>{title}</b>{detail && <small>{detail}</small>}</div>{children}</div>
}
function Action({ icon, title, detail, onClick, href }: { icon: ReactNode; title: string; detail?: string; onClick?: () => void; href?: string }) {
  const body = <>{icon}<div><b>{title}</b>{detail && <small>{detail}</small>}</div><ArrowRight size={16} /></>
  return href ? <a className="list-btn" href={href} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>{body}</a> : <button className="list-btn" onClick={onClick}>{body}</button>
}

export type SettingsProps = {
  open: boolean; onClose: () => void; settings: Settings; update: (patch: Partial<Settings>) => void
  permission: string; native: boolean; canInstall: boolean; installed: boolean; exactAllowed: boolean | null
  onNotifications: (on: boolean) => void; onTest: () => void; onExactAlarms: () => void; onSystemSettings: () => void
  onPinWidget: (kind: WidgetKind) => void; onInstall: () => void
  onExport: () => void; onImport: (file: File) => void; onTransfer: () => void
}

export function SettingsSheet(props: SettingsProps) {
  const { open, onClose, settings, update, permission, native } = props
  const [name, setName] = useState(settings.name)
  useEffect(() => { if (open) setName(settings.name) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const blocked = permission === 'denied'
  const unsupported = permission === 'unsupported'
  const notifyDetail = unsupported ? 'This browser cannot show notifications.'
    : blocked ? 'Blocked for this app. Tap to open settings and allow them.'
      : native ? 'Reminders, a weekly digest and the odd check-in. Buttons in each one let you put money aside without opening the app.'
        : 'Shown while the site or the installed app is open.'

  return <Sheet open={open} onClose={onClose} full kicker="Settings" title="Your wishlist">
    <div className="section">
      <span className="label">You</span>
      <label className="field" style={{ marginTop: 12 }}><span className="label">Your name</span>
        <input className="input" value={name} maxLength={30} placeholder="So the list can be yours" onChange={event => setName(event.target.value)} onBlur={() => update({ name: name.trim() })} onKeyDown={event => { if (event.key === 'Enter') (event.target as HTMLInputElement).blur() }} />
      </label>
      <label className="field"><span className="label">Currency</span>
        <select className="select" value={settings.currency || guessCurrency()} onChange={event => update({ currency: event.target.value })}>
          {[...new Set([settings.currency || guessCurrency(), ...CURRENCIES])].map(code => <option key={code} value={code}>{code} · {currencyName(code)}</option>)}
        </select>
      </label>
      <div className="field"><span className="label">Look</span>
        <div className="seg">{(['system', 'light', 'dark'] as Theme[]).map(theme => <button key={theme} className={settings.theme === theme ? 'on' : ''} onClick={() => update({ theme })}>{theme === 'system' ? 'Match phone' : theme === 'light' ? 'Day' : 'Night'}</button>)}</div>
      </div>
      <Row title="Haptics" detail="A small buzz when you add, save or get something."><Switch on={settings.haptics} onChange={haptics => update({ haptics })} label="Haptics" /></Row>
    </div>

    <div className="section">
      <span className="label">Notifications</span>
      <Row title="Notifications" detail={notifyDetail}>
        {blocked && native ? <button className="btn btn-small" onClick={props.onSystemSettings}>Allow</button>
          : <Switch on={settings.notifications && permission === 'granted'} onChange={props.onNotifications} label="Notifications" />}
      </Row>
      {settings.notifications && permission === 'granted' && <>
        <Row title="Weekly digest" detail="How every wish is coming along, once a week."><Switch on={settings.weeklyDigest} onChange={weeklyDigest => update({ weeklyDigest })} label="Weekly digest" /></Row>
        {settings.weeklyDigest && <div className="row2" style={{ padding: '12px 0' }}>
          <label className="field" style={{ marginBottom: 0 }}><span className="label">Day</span>
            <select className="select" value={settings.digestWeekday} onChange={event => update({ digestWeekday: Number(event.target.value) })}>{WEEKDAYS.map((day, index) => <option key={day} value={index + 1}>{day}</option>)}</select></label>
          <label className="field" style={{ marginBottom: 0 }}><span className="label">Time</span>
            <select className="select" value={settings.digestHour} onChange={event => update({ digestHour: Number(event.target.value) })}>{HOURS.map(hour => <option key={hour} value={hour}>{hourLabel(hour)}</option>)}</select></label>
        </div>}
        <Row title="Check-ins" detail="A nudge if you have not looked in for a few days."><Switch on={settings.checkIns} onChange={checkIns => update({ checkIns })} label="Check-ins" /></Row>
        <Action icon={<BellRing size={18} />} title="Send a test" detail="See what a reminder looks like." onClick={props.onTest} />
        {native && props.exactAllowed === false && <Action icon={<AlarmClock size={18} />} title="Exact reminder times" detail="Android may delay reminders by a few minutes. Allow alarms to make them punctual." onClick={props.onExactAlarms} />}
        {native && <Action icon={<Settings2 size={18} />} title="Notification categories" detail="Choose sound and style for reminders, digests, check-ins and celebrations." onClick={props.onSystemSettings} />}
      </>}
    </div>

    <div className="section">
      <span className="label">{native ? 'Home screen' : 'On your phone'}</span>
      {native ? <>
        <p className="hint" style={{ margin: '12px 0 0' }}>Tap a widget to put it on your home screen. You can also long-press the home screen, choose Widgets and find The Wishlist.</p>
        <div className="pins">
          {([['spotlight', 'Next up', 'One wish, with arrows to flip through', 'rrr'], ['pulse', 'Put aside', 'Your total and a quick add', 'r'], ['list', 'The list', 'Every wish, scrollable', '']] as const).map(([kind, title, detail]) =>
            <button key={kind} className="pin" onClick={() => props.onPinWidget(kind)}>
              <div className="pin-art" aria-hidden="true">{kind === 'list' ? <><i /><i /><i style={{ width: '60%' }} /></> : kind === 'pulse' ? <><i style={{ width: '40%', height: 10 }} /><i className="r" style={{ width: '70%' }} /></> : <><i style={{ width: '80%' }} /><i className="r" style={{ width: '45%' }} /></>}</div>
              <b>{title}</b><small>{detail}</small>
            </button>)}
        </div>
        <p className="hint" style={{ marginTop: 12 }}>Long-press the app icon for shortcuts. There is also a <b>New wish</b> tile for Quick Settings, and you can share a link or photo from any app to The Wishlist.</p>
      </> : <>
        {props.canInstall && !props.installed && <Action icon={<Download size={18} />} title="Install the web app" detail="Opens like an app and works offline." onClick={props.onInstall} />}
        <Action icon={<Smartphone size={18} />} title="Get the Android app" detail="Home screen widgets, notifications with buttons, sharing from other apps." href={APK_URL} />
      </>}
    </div>

    <div className="section">
      <span className="label">Your data</span>
      <p className="hint" style={{ margin: '12px 0 4px' }}>{native ? 'Everything stays on this phone, and the app keeps a safety copy that puts your list back if its storage is ever emptied. Save a backup now and then and keep the file somewhere else, like Drive.' : 'Everything stays in this browser. Nothing is uploaded anywhere.'}</p>
      <Action icon={<Upload size={18} />} title="Save a backup" detail="A small file with every wish, collection and deposit." onClick={props.onExport} />
      <label className="list-btn" style={{ cursor: 'pointer' }}><FileUp size={18} /><div><b>Restore a backup</b><small>Replaces what is here with the file’s contents.</small></div><ArrowRight size={16} />
        <input type="file" accept="application/json,.json" className="sr-only" onChange={event => { const file = event.target.files?.[0]; if (file) props.onImport(file); event.target.value = '' }} /></label>
      {!native && <Action icon={<Link2 size={18} />} title="Move my list to another device" detail="Makes a link that carries your list over (uploaded photos stay here)." onClick={props.onTransfer} />}
    </div>

    <div className="section">
      <span className="label">About</span>
      <Action icon={<ExternalLink size={18} />} title={`The Wishlist ${__APP_VERSION__}`} detail="What’s new, and older versions." href={RELEASES_URL} />
    </div>
  </Sheet>
}

/** First run: a cover page, a name and a currency. Notifications are offered later, when they mean something. */
export function Welcome({ open, onDone }: { open: boolean; onDone: (name: string, currency: string) => void }) {
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState(guessCurrency)
  if (!open) return null
  return <motion.div className="welcome" initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <div className="welcome-inner">
      <div className="dateline"><span className="date">{filmDate()} · FRAME 001</span><span className="label">{lightNow()}</span></div>
      <h1 className="hello"><span className="title-kicker">the</span><span className="title-main">wishlist<span className="stop">.</span></span></h1>
      <p className="welcome-lede">Keep the <em>things you’re hoping for</em> in one warm place, and watch each one fill with light as you put money aside.</p>
      <div className="welcome-steps">
        <div><b>01</b><span>Add the things you want, with a photo and a price.</span></div>
        <div><b>02</b><span>Put money aside whenever you can. Watch its ring of light fill.</span></div>
        <div><b>03</b><span>When it’s yours, the camera dates it.</span></div>
      </div>
      <form className="welcome-form" onSubmit={event => { event.preventDefault(); onDone(name, currency) }}>
        <label className="field" style={{ marginBottom: 0 }}><span className="label">What should we call you?</span>
          <input className="input big" value={name} maxLength={30} placeholder="Your first name" autoComplete="given-name" onChange={event => setName(event.target.value)} /></label>
        <label className="field" style={{ marginBottom: 0 }}><span className="label">Currency</span>
          <select className="select" value={currency} onChange={event => setCurrency(event.target.value)}>{[...new Set([currency, ...CURRENCIES])].map(code => <option key={code} value={code}>{code} · {currencyName(code)}</option>)}</select></label>
        <button type="submit" className="btn btn-sun btn-wide">Open my list <ArrowRight size={18} /></button>
        <button type="button" className="btn btn-ghost btn-wide" onClick={() => onDone('', currency)}>Skip for now</button>
      </form>
    </div>
  </motion.div>
}
