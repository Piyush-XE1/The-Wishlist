import { Capacitor, registerPlugin } from '@capacitor/core'
import type { PluginListenerHandle } from '@capacitor/core'

export const isNative = Capacitor.isNativePlatform()
export const isAndroid = Capacitor.getPlatform() === 'android'

export type WidgetWish = {
  id: string; title: string; category: string; color: string; kind: string
  price: number | null; saved: number; priority: string; image: string; note: string
}
export type WidgetPayload = {
  name: string
  totals: { open: number; granted: number; saved: number; goal: number; percent: number }
  wishes: WidgetWish[]
  updatedAt: number
}
export type IncomingShare = { title?: string; text?: string; url?: string; image?: string }
export type WidgetKind = 'spotlight' | 'pulse' | 'list'

/** Implemented natively by WishBridgePlugin.java. */
interface WishBridgePlugin {
  updateWidgets(options: { data: string }): Promise<void>
  setShortcuts(options: { shortcuts: { id: string; title: string; subtitle: string }[] }): Promise<void>
  requestPinWidget(options: { kind: WidgetKind }): Promise<{ supported: boolean }>
  getPendingShare(): Promise<IncomingShare & { present: boolean }>
  openNotificationSettings(): Promise<void>
  addListener(event: 'shareReceived', handler: (share: IncomingShare) => void): Promise<PluginListenerHandle>
}

const noop = async () => undefined
export const WishBridge = registerPlugin<WishBridgePlugin>('WishBridge', {
  web: () => ({
    updateWidgets: noop, setShortcuts: noop, openNotificationSettings: noop,
    requestPinWidget: async () => ({ supported: false }),
    getPendingShare: async () => ({ present: false }),
    addListener: async () => ({ remove: noop }),
  }) as unknown as WishBridgePlugin,
})
