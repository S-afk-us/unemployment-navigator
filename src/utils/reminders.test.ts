import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Reminder } from '../rules/reminders'

const calls: string[] = []
const phone = {
  platform: 'android',
  permission: 'granted',
  isBroken: false,
  waiting: [] as Array<{ id: number; title: string; body: string; isExactNotification: boolean }>,
}

/** Finishes a little later, like a real phone, so overlapping changes would show up. */
const later = async (name: string, run: () => void = () => {}) => {
  calls.push(name)
  await new Promise((done) => setTimeout(done, 1))
  if (phone.isBroken) throw new Error('phone error')
  run()
}

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => phone.platform },
}))
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    cancelAll: () => later('cancelAll', () => void (phone.waiting = [])),
    checkPermissions: async () => {
      await later('checkPermissions')
      return { display: phone.permission }
    },
    requestPermissions: async () => {
      await later('requestPermissions')
      return { display: phone.permission }
    },
    createChannel: () => later('createChannel'),
    schedule: ({ notifications }: { notifications: typeof phone.waiting }) =>
      later('schedule', () => void phone.waiting.push(...notifications)),
  },
}))

const inDays = (days: number, title = `in ${days}`): Reminder => ({
  at: new Date(Date.now() + days * 86_400_000),
  title,
  about: 'Your 21-day appeal deadline',
})

const load = () => import('./reminders')

beforeEach(() => {
  vi.resetModules()
  calls.length = 0
  Object.assign(phone, { platform: 'android', permission: 'granted', isBroken: false, waiting: [] })
})
afterEach(() => vi.clearAllMocks())

it('replaces what was waiting, and leaves out times that have passed', async () => {
  const { setReminders } = await load()
  await setReminders([inDays(1), inDays(2)])
  expect(await setReminders([inDays(-1), inDays(3)])).toBeNull()
  expect(phone.waiting.map((n) => n.title)).toEqual(['in 3'])
})

it('never tells the phone what a reminder is about', async () => {
  const { setReminders } = await load()
  await setReminders([inDays(1)])
  expect(JSON.stringify(phone.waiting)).not.toMatch(/appeal/)
})

it('never asks for exact timing, which would open a settings screen', async () => {
  const { setReminders } = await load()
  await setReminders([inDays(1), inDays(2)])
  expect(phone.waiting.map((n) => n.isExactNotification)).toEqual([false, false])
})

it('only cancels when there is nothing to remind about', async () => {
  const { setReminders } = await load()
  await setReminders([inDays(1)])
  calls.length = 0
  await setReminders([])
  expect(calls).toEqual(['cancelAll'])
  expect(phone.waiting).toEqual([])
})

it('says so when the phone blocks alerts, without asking again', async () => {
  phone.permission = 'denied'
  const { askToRemind, setReminders } = await load()
  expect(await setReminders([inDays(1)])).toBe('blocked')
  expect(calls).toEqual(['cancelAll', 'checkPermissions'])
  expect(await askToRemind()).toBe(false)
})

it('reports a failure, then works again', async () => {
  const { askToRemind, setReminders } = await load()
  phone.isBroken = true
  expect(await setReminders([inDays(1)])).toBe('failed')
  expect(await askToRemind()).toBe(false)
  phone.isBroken = false
  expect(await setReminders([inDays(1)])).toBeNull()
  expect(phone.waiting).toHaveLength(1)
})

it('keeps only the last of several quick changes', async () => {
  const { setReminders } = await load()
  await Promise.all([setReminders([inDays(1)]), setReminders([]), setReminders([inDays(5)])])
  expect(phone.waiting.map((n) => n.title)).toEqual(['in 5'])
})

it('sets up a notification channel on Android only', async () => {
  const { setReminders } = await load()
  await setReminders([inDays(1)])
  expect(calls).toContain('createChannel')

  vi.resetModules()
  calls.length = 0
  phone.platform = 'ios'
  await (await load()).setReminders([inDays(1)])
  expect(calls).not.toContain('createChannel')
  expect(calls).toContain('schedule')
})
