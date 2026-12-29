import { describe, expect, it } from 'vitest'
import {
  cameFrom,
  FIELD_STEP,
  isSameScreen,
  readHistoryEntry,
  toHistoryEntry,
  type Screen,
} from './screens'

const START: Screen = { view: 'welcome', step: 0 }
const PLAN: Screen = { view: 'plan', step: 0 }
const formStep = (step: number): Screen => ({ view: 'intake', step })

describe('screens kept in browser history', () => {
  it.each([START, PLAN, { view: 'rules', step: 0 } as Screen, formStep(0), formStep(3)])(
    'comes back to the same screen: $view, step $step',
    (screen) => {
      expect(readHistoryEntry(toHistoryEntry(screen, START), true)).toEqual(screen)
    },
  )

  it('returns to every step that has a question on it', () => {
    for (const step of Object.values(FIELD_STEP)) {
      expect(readHistoryEntry(toHistoryEntry(formStep(step)), false)).toEqual(formStep(step))
    }
  })

  it('goes to the start screen when the plan has been cleared', () => {
    expect(readHistoryEntry(toHistoryEntry(PLAN), false)).toEqual(START)
  })

  it('does not jump to the same question again on the way back', () => {
    const entry = toHistoryEntry({ view: 'intake', step: 2, target: 'lastDayWorked' }, PLAN)
    expect(entry).toEqual({ view: 'intake', step: 2, from: { view: 'plan', step: 0 } })
  })

  it.each([
    null,
    undefined,
    'plan',
    7,
    [],
    {},
    { view: 'settings', step: 0 },
    { view: 'toString', step: 0 },
    { view: 'intake' },
    { view: 'intake', step: 4 },
    { view: 'intake', step: -1 },
    { view: 'intake', step: 1.5 },
    { view: 'intake', step: '1' },
  ])('ignores an entry it does not recognize: %j', (state) => {
    expect(readHistoryEntry(state, true)).toBeNull()
    expect(cameFrom(state, START)).toBe(false)
  })
})

describe('cameFrom', () => {
  it('knows when the browser can go back to the previous step', () => {
    expect(cameFrom(toHistoryEntry(formStep(2), formStep(1)), formStep(1))).toBe(true)
  })

  it('says no when the previous entry is a different step or screen', () => {
    // Someone opened step 3 straight from the plan, so step 2 is not behind them.
    expect(cameFrom(toHistoryEntry(formStep(2), PLAN), formStep(1))).toBe(false)
    expect(cameFrom(toHistoryEntry(formStep(2), formStep(3)), formStep(1))).toBe(false)
  })

  it('says no on the first screen, where going back would leave the site', () => {
    expect(cameFrom(toHistoryEntry(formStep(0)), START)).toBe(false)
  })
})

describe('isSameScreen', () => {
  it('treats each form step as its own screen and ignores the question', () => {
    expect(isSameScreen(formStep(1), formStep(2))).toBe(false)
    expect(isSameScreen(formStep(0), START)).toBe(false)
    expect(isSameScreen(formStep(2), { ...formStep(2), target: 'feinStatus' })).toBe(true)
  })
})
