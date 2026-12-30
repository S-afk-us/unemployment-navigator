import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_INTAKE, type PersistedState } from '../types/claim'

const KEY = 'claimpath_state_v1'

/** Stands in for a storage place, and can be told to fail. */
function fakeStorage() {
  const saved = new Map<string, string>()
  const place = {
    saved,
    broken: false,
    getItem: (key: string) => place.use(() => saved.get(key) ?? null),
    setItem: (key: string, value: string) => place.use(() => void saved.set(key, value)),
    removeItem: (key: string) => place.use(() => void saved.delete(key)),
    use<T>(action: () => T): T {
      if (place.broken) throw new Error('storage is unavailable')
      return action()
    },
  }
  return place
}

let browser: ReturnType<typeof fakeStorage>
let phone: ReturnType<typeof fakeStorage>

/** Loads the storage code as it would run on the website or in one of the apps. */
async function openOn(platform: 'website' | 'app') {
  vi.resetModules()
  vi.doMock('@capacitor/core', () => ({
    Capacitor: { isNativePlatform: () => platform === 'app', getPlatform: () => 'android' },
  }))
  vi.doMock('@capacitor/preferences', () => ({
    Preferences: {
      get: async ({ key }: { key: string }) => ({ value: phone.getItem(key) }),
      set: async ({ key, value }: { key: string; value: string }) => phone.setItem(key, value),
      remove: async ({ key }: { key: string }) => phone.removeItem(key),
    },
  }))
  return import('./storage')
}

const ANSWERED: PersistedState = {
  intake: { ...DEFAULT_INTAKE, firstName: 'Riley', companyName: 'Acme' },
  completedActionIds: ['pa-register-careerlink'],
  checkedDocumentIds: [],
  preferredFilingStateOverride: null,
  lastSavedAt: null,
  hasCompletedIntake: false,
  remindersOn: true,
}

beforeEach(() => {
  browser = fakeStorage()
  phone = fakeStorage()
  vi.stubGlobal('window', { localStorage: browser })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.doUnmock('@capacitor/core')
  vi.doUnmock('@capacitor/preferences')
})

describe.each(['website', 'app'] as const)('saving answers in the %s', (platform) => {
  const place = () => (platform === 'app' ? phone : browser)
  const otherPlace = () => (platform === 'app' ? browser : phone)

  it('brings answers back, and keeps them in one place only', async () => {
    const storage = await openOn(platform)
    await storage.savePersistedState(ANSWERED)
    expect([...place().saved.keys()]).toEqual([KEY])
    expect(otherPlace().saved.size).toBe(0)

    const loaded = await (await openOn(platform)).loadPersistedState()
    expect(loaded).toEqual({ ...ANSWERED, lastSavedAt: expect.any(String) })
  })

  it('leaves nothing behind after a reset', async () => {
    const storage = await openOn(platform)
    await storage.savePersistedState(ANSWERED)
    await storage.clearPersistedState()
    expect(place().saved.size).toBe(0)
    expect(await storage.loadPersistedState()).toEqual(storage.createEmptyState())
  })

  it('starts empty instead of crashing when nothing readable is saved', async () => {
    const storage = await openOn(platform)
    expect(await storage.loadPersistedState()).toEqual(storage.createEmptyState())
    place().saved.set(KEY, '{not json')
    expect(await storage.loadPersistedState()).toEqual(storage.createEmptyState())
  })

  it('keeps working when storage is unavailable', async () => {
    const storage = await openOn(platform)
    place().broken = true
    await expect(storage.savePersistedState(ANSWERED)).resolves.toBeUndefined()
    await expect(storage.clearPersistedState()).resolves.toBeUndefined()
    expect(await storage.loadPersistedState()).toEqual(storage.createEmptyState())
  })
})

it('saves on the website before the page can close', async () => {
  const storage = await openOn('website')
  void storage.savePersistedState(ANSWERED)
  expect(browser.saved.has(KEY)).toBe(true)
})

it('says where answers are kept', async () => {
  await openOn('website')
  expect((await import('./platform')).SAVED_PLACE).toBe('in this browser')
  await openOn('app')
  expect((await import('./platform')).SAVED_PLACE).toBe('on this device')
})
