import { useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlarmClock, ArrowUpRight, Bell, Download, ExternalLink, Globe, LayoutGrid, Link2, Moon, MonitorSmartphone, Smartphone, Sparkles, Sun, Upload, Vibrate } from 'lucide-react'
import type { Settings, Theme } from '../core/settings'
import { WEEKDAYS } from '../core/settings'
import type { WidgetKind } from '../native/bridge'
import { APK_URL, RELEASES_URL, SITE_URL } from '../native/links'
import { Sheet } from './Sheet'
import { ease, spring } from './fx'

export type ConnectProps = {
  open: boolean; onClose: () => void; settings: Settings; update: (patch: Partial<Settings>) => void
  permission: string; native: boolean; canInstall: boolean; installed: boolean
  onNotifications: (on: boolean) => void; onTest: () => void; onExactAlarms: () => void; onSystemSettings: () => void
  onPinWidget: (kind: WidgetKind) => void; onInstall: () => void
  onExport: () => void; onImport: (file: File) => void; onTransfer: () => void
}

function Toggle({ on, onChange, label, hint, icon }: { on: boolean; onChange: (on: boolean) => void; label: string; hint?: string; icon: ReactNode }) {
  return <button type="button" className="toggle-row" onClick={() => onChange(!on)} aria-pressed={on}>
    <span className="toggle-icon">{icon}</span><span className="toggle-text"><b>{label}</b>{hint && <small>{hint}</small>}</span><span className={`switch ${on ? 'switch-on' : ''}`}><i /></span>
  </button>
}

const WIDGETS: { kind: WidgetKind; name: string; blurb: string }[] = [
  { kind: 'spotlight', name: 'Spotlight', blurb: 'One wish, its picture and progress. Flip through with a tap.' },
  { kind: 'pulse', name: 'Savings pulse', blurb: 'Your total saved, overall progress and a quick “+”.' },
  { kind: 'list', name: 'Wish list', blurb: 'A scrollable list of everything you’re wishing for.' },
]

export function ConnectSheet(props: ConnectProps) {
  const { settings, update, permission, native } = props
  const themes: { value: Theme; label: string; icon: ReactNode }[] = [{ value: 'system', label: 'Auto', icon: <MonitorSmartphone size={15} /> }, { value: 'dark', label: 'Night', icon: <Moon size={15} /> }, { value: 'light', label: 'Day', icon: <Sun size={15} /> }]
  const notifyOn = settings.notifications && permission === 'granted'
  return <Sheet id="connect" open={props.open} onClose={props.onClose} wide kicker="Stay connected" title="Make it yours." intro="Notifications, home screen widgets and ways to take your list everywhere.">
    <div className="connect">
      <section className="connect-group">
        <h3>You</h3>
        <label className="field field-full"><span>What should we call you?</span><input maxLength={24} placeholder="Your name" value={settings.name} onChange={event => update({ name: event.target.value })} /></label>
        <div className="field"><span>Look</span><div className="segmented">{themes.map(theme => <button type="button" key={theme.value} className={settings.theme === theme.value ? 'on' : ''} onClick={() => update({ theme: theme.value })}>{settings.theme === theme.value && <motion.i layoutId="theme-pill" transition={spring} />}<span>{theme.icon}{theme.label}</span></button>)}</div></div>
        <Toggle on={settings.haptics} onChange={haptics => update({ haptics })} label="Haptic feedback" hint="A little buzz when you save or celebrate." icon={<Vibrate size={18} />} />
      </section>

      <section className="connect-group">
        <h3>Notifications</h3>
        {permission === 'unsupported' ? <p className="connect-note">This browser can’t show notifications. Install the app for reminders.</p> : <>
          <Toggle on={notifyOn} onChange={props.onNotifications} label="Allow notifications" hint={permission === 'denied' ? (native ? 'Blocked in system settings — tap to open them.' : 'Blocked by your browser — allow them in this site’s settings.') : 'Wish reminders, a weekly digest and celebrations.'} icon={<Bell size={18} />} />
          <AnimatePresence initial={false}>{notifyOn && <motion.div className="connect-sub" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease }}>
            <Toggle on={settings.weeklyDigest} onChange={weeklyDigest => update({ weeklyDigest })} label="Weekly digest" hint="How every wish is coming along, once a week." icon={<Sparkles size={18} />} />
            {settings.weeklyDigest && <div className="form-row">
              <label className="field"><span>Day</span><select value={settings.digestWeekday} onChange={event => update({ digestWeekday: Number(event.target.value) })}>{WEEKDAYS.map((day, i) => <option key={day} value={i + 1}>{day}</option>)}</select></label>
              <label className="field"><span>Time</span><select value={settings.digestHour} onChange={event => update({ digestHour: Number(event.target.value) })}>{Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{new Date(2000, 0, 1, hour).toLocaleTimeString(undefined, { hour: 'numeric' })}</option>)}</select></label>
            </div>}
            <Toggle on={settings.checkIns} onChange={checkIns => update({ checkIns })} label="Gentle check-ins" hint="A nudge if you haven’t visited in a few days." icon={<Smartphone size={18} />} />
            <div className="connect-buttons">
              <button className="button-soft" onClick={props.onTest}><Bell size={16} /> Send a test</button>
              {native && <button className="button-ghost" onClick={props.onExactAlarms}><AlarmClock size={16} /> On-time reminders</button>}
              {native && <button className="button-ghost" onClick={props.onSystemSettings}>Channels <ArrowUpRight size={15} /></button>}
            </div>
          </motion.div>}</AnimatePresence>
        </>}
      </section>

      <section className="connect-group">
        <h3>{native ? 'Home screen widgets' : 'Get the app'}</h3>
        {native ? <div className="widget-picks">{WIDGETS.map(widget => <button key={widget.kind} className={`widget-pick widget-pick-${widget.kind}`} onClick={() => props.onPinWidget(widget.kind)}>
          <span className="widget-mini" aria-hidden="true"><i /><i /><i /></span><b>{widget.name}</b><small>{widget.blurb}</small><span className="widget-add"><LayoutGrid size={14} /> Add to home screen</span>
        </button>)}</div> : <div className="get-app">
          <a className="get-app-card" href={APK_URL}><Smartphone size={22} /><span><b>Android app</b><small>Widgets, reminders with quick actions, share-to-wishlist.</small></span><Download size={18} /></a>
          {props.installed ? <div className="get-app-card get-app-done"><Sparkles size={22} /><span><b>Installed</b><small>You’re using the installed web app.</small></span></div>
            : <button className="get-app-card" onClick={props.onInstall} disabled={!props.canInstall}><Globe size={22} /><span><b>Install on this device</b><small>{props.canInstall ? 'Works offline, opens like an app.' : 'Use your browser’s “Install” or “Add to Home Screen”.'}</small></span><ArrowUpRight size={18} /></button>}
          <a className="text-link" href={RELEASES_URL} target="_blank" rel="noreferrer">All releases <ExternalLink size={13} /></a>
        </div>}
      </section>

      <section className="connect-group">
        <h3>Take your list anywhere</h3>
        <div className="connect-buttons">
          <button className="button-soft" onClick={props.onTransfer}><Link2 size={16} /> {native ? 'Open on the web' : 'Copy transfer link'}</button>
          <button className="button-ghost" onClick={props.onExport}><Download size={16} /> Back up</button>
          <label className="button-ghost file-button"><input type="file" accept="application/json,.json" onChange={event => { const file = event.target.files?.[0]; if (file) props.onImport(file); event.target.value = '' }} /><Upload size={16} /> Restore</label>
        </div>
        <p className="connect-note">A transfer link carries your whole list (except uploaded photos) to another phone, browser or the app. {native && <>The website lives at <a href={SITE_URL} target="_blank" rel="noreferrer">{SITE_URL.replace(/^https:\/\//, '')}</a>.</>}</p>
      </section>
      <p className="connect-version">The Wishlist · v{__APP_VERSION__}</p>
    </div>
  </Sheet>
}

export function Onboarding({ open, onDone, native }: { open: boolean; onDone: (name: string, notify: boolean) => void; native: boolean }) {
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const steps = [
    { kicker: 'Welcome', title: <>A little book for<br /><em className="accent-text">everything you hope for.</em></>, body: 'Objects, places, someday plans. Save toward them, set reminders, and celebrate when they come true.' },
    { kicker: 'First things first', title: <>What should we<br /><em className="accent-text">call you?</em></>, body: 'It’s just for you — your list stays on this device.' },
    { kicker: 'Stay in touch', title: <>Want a gentle<br /><em className="accent-text">nudge now and then?</em></>, body: native ? 'Reminders with one-tap “add savings”, a weekly digest, and home screen widgets that keep your wishes in sight.' : 'Reminders and a weekly digest — right here in your browser.' },
  ]
  const current = steps[step]
  return <AnimatePresence>{open && <motion.div className="onboarding" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.5 } }}>
    <div className="onboarding-orb" />
    <AnimatePresence mode="wait">
      <motion.div key={step} className="onboarding-card" initial={{ opacity: 0, y: 30, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -20, filter: 'blur(10px)' }} transition={{ duration: 0.55, ease }}>
        <span className="kicker">{current.kicker}</span>
        <h2>{current.title}</h2>
        <p>{current.body}</p>
        {step === 1 && <input className="onboarding-input" autoFocus maxLength={24} placeholder="Your name" value={name} onChange={event => setName(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') setStep(2) }} />}
        <div className="onboarding-actions">
          {step < 2 ? <button className="button-glow" onClick={() => setStep(step + 1)}>{step === 0 ? 'Begin' : name.trim() ? `Nice to meet you, ${name.trim()}` : 'Continue'} <ArrowUpRight size={17} /></button>
            : <><button className="button-glow" onClick={() => onDone(name, true)}><Bell size={17} /> Yes, keep me posted</button><button className="button-ghost" onClick={() => onDone(name, false)}>Maybe later</button></>}
        </div>
      </motion.div>
    </AnimatePresence>
    <div className="onboarding-dots">{steps.map((_, i) => <i key={i} className={i === step ? 'on' : ''} />)}</div>
    <button className="onboarding-skip" onClick={() => onDone(name, false)}>Skip</button>
  </motion.div>}</AnimatePresence>
}
