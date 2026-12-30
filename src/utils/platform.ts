import { Capacitor } from '@capacitor/core'

/** True in the iPhone and Android apps, false on the website. */
export const isPhoneApp = Capacitor.isNativePlatform()

export const isAndroidApp = isPhoneApp && Capacitor.getPlatform() === 'android'

/** How we describe where answers are kept, to follow words like "saved" or "stay". */
export const SAVED_PLACE = isPhoneApp ? 'on this device' : 'in this browser'
