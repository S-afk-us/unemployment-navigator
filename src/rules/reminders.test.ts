import { describe, expect, it } from 'vitest'
import { DEFAULT_INTAKE, type AnsweredIntake } from '../types/claim'
import { evaluateClaimPlan } from './engine'
import { getReminders } from './reminders'

const at = (iso: string, hour = 9) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d, hour)
}

const remindersOn = (
  iso: string,
  intake: Partial<AnsweredIntake>,
  completed: string[] = [],
  hour?: number,
) => {
  const answers = {
    ...DEFAULT_INTAKE,
    separationReason: 'layoff',
    ...intake,
  } as AnsweredIntake
  return getReminders(evaluateClaimPlan(answers, null, at(iso, hour)), completed)
}

const FILED = { claimStage: 'initial_submitted', claimFiledDate: '2026-12-29' } as const
const DECIDED = {
  claimStage: 'got_determination',
  claimFiledDate: '2026-11-02',
  determinationDate: '2026-12-21',
} as const

const dates = (reminders: ReturnType<typeof getReminders>, about: RegExp) =>
  reminders.filter((r) => about.test(r.about)).map((r) => r.at.toDateString())

describe('certification reminders', () => {
  it('start with the first certification and repeat every Sunday', () => {
    const sundays = remindersOn('2026-12-30', FILED).filter((r) => /certification/.test(r.about))
    expect(sundays).toHaveLength(26)
    expect(sundays[0].at.toDateString()).toBe('Sun Jan 03 2027')
    expect(sundays[1].at.toDateString()).toBe('Sun Jan 10 2027')
    expect(new Set(sundays.map((r) => r.at.getDay()))).toEqual(new Set([0]))
  })

  it('stay at 10 in the morning when the clocks change', () => {
    const hours = remindersOn('2026-12-30', FILED).map((r) => [r.at.getHours(), r.at.getMinutes()])
    expect(new Set(hours.map(String))).toEqual(new Set(['10,0']))
  })

  it('fall on the same dates no matter when that week the app is opened', () => {
    const early = dates(remindersOn('2027-01-11', FILED), /certification/)
    const late = dates(remindersOn('2027-01-16', FILED, [], 23), /certification/)
    expect(late).toEqual(early)
  })

  it('carry on after the step is checked off, because another one follows', () => {
    const all = remindersOn('2026-12-30', FILED)
    const checked = remindersOn('2026-12-30', FILED, ['pa-weekly-certification'])
    expect(checked).toEqual(all)
  })

  it('wait until the claim is filed', () => {
    const reminders = remindersOn('2026-12-28', { claimStage: 'not_yet' })
    expect(dates(reminders, /certification|deadline/)).toEqual([])
    expect(reminders).toHaveLength(1)
    expect(reminders[0].at.toDateString()).toBe('Wed Dec 30 2026')
  })

  it.each(['NJ', 'OTHER'] as const)('are never guessed for %s', (state) => {
    const reminders = remindersOn('2026-12-30', {
      ...DECIDED,
      residenceState: state,
      primaryWorkState: state,
    })
    expect(dates(reminders, /certif/i)).toEqual([])
  })
})

describe('deadline reminders', () => {
  it('come a week before, two days before, and on the day', () => {
    expect(dates(remindersOn('2026-12-30', DECIDED), /appeal/)).toEqual([
      'Mon Jan 04 2027',
      'Sat Jan 09 2027',
      'Mon Jan 11 2027',
    ])
    expect(dates(remindersOn('2026-12-30', FILED), /CareerLink/)).toEqual([
      'Thu Jan 21 2027',
      'Tue Jan 26 2027',
      'Thu Jan 28 2027',
    ])
  })

  it('stop once the step is checked off', () => {
    const reminders = remindersOn('2026-12-30', DECIDED, ['pa-appeal-deadline-21'])
    expect(dates(reminders, /appeal/)).toEqual([])
  })
})

describe('every reminder', () => {
  const all = [
    remindersOn('2026-12-30', FILED),
    remindersOn('2026-12-30', DECIDED),
    remindersOn('2026-12-30', { claimStage: 'not_yet' }),
    remindersOn('2026-12-30', { claimStage: 'reopen_or_additional' }),
    remindersOn('2026-12-30', { claimStage: 'initial_submitted', claimFiledDate: '' }),
  ]

  it('keeps the lock screen vague', () => {
    for (const { title } of all.flat()) {
      expect(title).not.toMatch(/unemploy|claim|appeal|certif|careerlink|benefit|fired|laid/i)
    }
  })

  it('fits the 64 alerts an iPhone keeps waiting, soonest first', () => {
    for (const reminders of all) {
      expect(reminders.length).toBeGreaterThan(0)
      expect(reminders.length).toBeLessThanOrEqual(64)
      const times = reminders.map((r) => r.at.getTime())
      expect(times).toEqual([...times].sort((a, b) => a - b))
    }
  })
})
