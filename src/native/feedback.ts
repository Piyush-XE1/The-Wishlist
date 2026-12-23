import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { Share } from '@capacitor/share'
import { isNative } from './bridge'

let enabled = true
export const setHapticsEnabled = (value: boolean) => { enabled = value }

type Feel = 'tap' | 'soft' | 'success' | 'warning' | 'celebrate'

/** A small physical response for actions. Falls back to the Vibration API on the web. */
export function feel(kind: Feel = 'tap') {
  if (!enabled) return
  if (isNative) {
    if (kind === 'success') void Haptics.notification({ type: NotificationType.Success })
    else if (kind === 'warning') void Haptics.notification({ type: NotificationType.Warning })
    else if (kind === 'celebrate') {
      void Haptics.impact({ style: ImpactStyle.Heavy })
      window.setTimeout(() => void Haptics.impact({ style: ImpactStyle.Medium }), 120)
      window.setTimeout(() => void Haptics.impact({ style: ImpactStyle.Light }), 240)
    } else void Haptics.impact({ style: kind === 'soft' ? ImpactStyle.Light : ImpactStyle.Medium })
    return
  }
  const patterns: Record<Feel, number | number[]> = { tap: 8, soft: 4, success: [10, 40, 18], warning: [30, 50, 30], celebrate: [14, 60, 14, 60, 28] }
  try { navigator.vibrate?.(patterns[kind]) } catch { /* unsupported */ }
}

/** Share through the system sheet; copy to the clipboard when there is none. Returns what happened. */
export async function shareText(title: string, text: string, url?: string): Promise<'shared' | 'copied' | 'cancelled'> {
  try {
    if (isNative) { await Share.share({ title, text, url, dialogTitle: title }); return 'shared' }
    if (navigator.share) { await navigator.share({ title, text, url }); return 'shared' }
    await navigator.clipboard.writeText([text, url].filter(Boolean).join('\n'))
    return 'copied'
  } catch {
    return 'cancelled'
  }
}
