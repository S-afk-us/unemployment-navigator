import { LocalNotifications } from '@capacitor/local-notifications'
import type { Reminder } from '../rules/reminders'
import { isAndroidApp } from './platform'

/** `blocked`: the phone's settings stop our alerts. `failed`: anything else that went wrong. */
export type ReminderProblem = 'blocked' | 'failed' | null

const CHANNEL_ID = 'reminders'

/** Asks for permission to show alerts. The phone only shows its question the first time or two. */
export async function askToRemind(): Promise<boolean> {
  try {
    return (await LocalNotifications.requestPermissions()).display === 'granted'
  } catch {
    return false
  }
}

async function replaceReminders(reminders: Reminder[]): Promise<ReminderProblem> {
  try {
    await LocalNotifications.cancelAll()
    // The phone would show one from the past right away.
    const upcoming = reminders.filter(({ at }) => at.getTime() > Date.now())
    if (upcoming.length === 0) return null
    // Scheduling without permission would make the phone ask again, out of the blue.
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return 'blocked'
    if (isAndroidApp) {
      await LocalNotifications.createChannel({ id: CHANNEL_ID, name: 'Reminders' })
    }
    await LocalNotifications.schedule({
      notifications: upcoming.map(({ at, title }, i) => ({
        id: i + 1,
        title,
        body: 'Open ClaimPath to see what to do.',
        channelId: CHANNEL_ID,
        schedule: { at, allowWhileIdle: true },
        // To the minute isn't needed, and asking for it sends people to a phone settings screen.
        isExactNotification: false,
      })),
    })
    return null
  } catch {
    return 'failed'
  }
}

let lastChange: Promise<ReminderProblem> = Promise.resolve(null)

/** Replaces every alert waiting on the phone. Changes take turns, so quick ones can't get mixed. */
export function setReminders(reminders: Reminder[]): Promise<ReminderProblem> {
  lastChange = lastChange.then(() => replaceReminders(reminders))
  return lastChange
}

/** Runs when someone taps one of our alerts. Returns a way to stop listening. */
export function onReminderTapped(run: () => void): () => void {
  const listener = LocalNotifications.addListener('localNotificationActionPerformed', run)
  return () => void listener.then((handle) => handle.remove())
}
