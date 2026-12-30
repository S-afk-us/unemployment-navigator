import { describe, expect, it } from 'vitest'
import { DEFAULT_INTAKE, type AnsweredIntake } from '../types/claim'
import { evaluateClaimPlan } from './engine'
import { describeDue } from './nextSteps'
import type { StateRulePack } from './schema'
import { getStatePack, STATE_REGISTRY } from './states/registry'

/**
 * Facts that were wrong, checked against official pages on 2026-12-30. Each state's sources list has
 * the page. Only change one of these after reading that page again.
 */

const planOn = (iso: string, intake: Partial<AnsweredIntake>) => {
  const [y, m, d] = iso.split('-').map(Number)
  const answers = { ...DEFAULT_INTAKE, separationReason: 'layoff', claimStage: 'not_yet', ...intake }
  return evaluateClaimPlan(answers as AnsweredIntake, null, new Date(y, m - 1, d, 10))
}
type Plan = ReturnType<typeof planOn>
const step = (plan: Plan, id: string) => plan.actions.find((a) => a.id === id)!
const when = (plan: Plan, id: string) => plan.timeline.find((m) => m.id === id)!

const PA = getStatePack('PA')
const wordsOf = (pack: StateRulePack, id: string) =>
  JSON.stringify(
    [...pack.actionRules, ...pack.eligibilityFlags, ...pack.documentRules].find((r) => r.id === id),
  )

describe('when to apply in Pennsylvania', () => {
  // Dec 31, 2026 is a Thursday.
  it.each([
    ['a last day late in the week', '2026-12-31', 'Jan 3, 2027'],
    ['a last day early in the week', '2026-12-28', 'Dec 30, 2026'],
    ['a last day next month', '2027-01-29', 'Jan 31, 2027'],
    ['a last day last week', '2026-12-25', 'Dec 30, 2026'],
    ['no last day', '', 'Dec 30, 2026'],
  ])('allows for %s', (_, lastDayWorked, expected) => {
    expect(when(planOn('2026-12-30', { lastDayWorked }), 'ms-file-now').dateLabel).toBe(expected)
  })

  it('moves every date that depends on it, and says why', () => {
    const plan = planOn('2026-12-30', { lastDayWorked: '2026-12-31' })
    expect(plan.intro.explanation).toContain('Wait until Jan 3, 2027')
    expect(describeDue(step(plan, 'pa-file-initial-online'))).toBe('Wait until Jan 3, 2027')
    expect(when(plan, 'ms-first-cert').dateLabel).toBe('Jan 10, 2027')
    expect(plan.baseYear.quarterLabel).toBe('Q4 2025 – Q3 2026')
  })

  it('doesn’t make someone wait if they’re still working some hours', () => {
    const plan = planOn('2026-12-30', {
      lastDayWorked: '2026-12-31',
      separationReason: 'reduced_hours',
    })
    expect(when(plan, 'ms-file-now').dateLabel).toBe('Dec 30, 2026')
  })
})

describe('Pennsylvania facts that used to be wrong', () => {
  it('has one way back into a claim: reopening it', () => {
    const text = JSON.stringify([PA.actionRules, PA.eligibilityFlags])
    expect(text).not.toMatch(/additional claim/i)
    expect(wordsOf(PA, 'pa-flag-reopen-or-new')).toMatch(/even if you’ve had another job/)
  })

  it('works out part-time pay from the weekly rate plus the credit', () => {
    expect(wordsOf(PA, 'pa-flag-reduced-hours')).toMatch(
      /adds your weekly benefit rate and your partial benefit credit, then subtracts/,
    )
  })

  it('doesn’t tell school contractors that the school break rule covers them', () => {
    expect(wordsOf(PA, 'pa-flag-school')).toMatch(/doesn’t apply if you work for an outside company/)
  })

  it('uses the phone line’s real name, and says it needs a PIN', () => {
    expect(JSON.stringify(PA)).not.toMatch(/Automated Telephone/)
    expect(wordsOf(PA, 'pa-weekly-certification')).toMatch(/Pennsylvania Teleclaims.*PIN/)
  })

  it('gives naturalized and authorized workers PA’s 14-day deadline', () => {
    expect(wordsOf(PA, 'doc-work-auth')).toMatch(/within 14 days.*greencard@pa\.gov/)
    expect(wordsOf(PA, 'doc-work-auth-if-needed')).toMatch(/within 14 days.*greencard@pa\.gov/)
  })

  it('says who has to prove what about a drug test', () => {
    expect(wordsOf(PA, 'pa-flag-drug-test')).toMatch(/unless you can show/)
  })
})

describe('the facts for each state', () => {
  it.each([
    ['PA', 21, true, true],
    ['NJ', 21, true, false],
    ['NY', 30, undefined, true],
    ['OH', 21, true, true],
    ['DE', 15, undefined, false],
    ['MD', 15, undefined, false],
    ['WV', 8, undefined, true],
    ['VA', 30, undefined, true],
    ['OTHER', undefined, undefined, undefined],
  ] as const)('are right for %s', (code, appealDays, rollsOver, waitingWeek) => {
    const pack = getStatePack(code)
    expect(pack.appealDays).toBe(appealDays)
    expect(pack.appealRollsToBusinessDay).toBe(rollsOver)
    expect(pack.waitingWeek).toBe(waitingWeek)
  })

  it('cite a source for the waiting week, not just the appeal', () => {
    for (const pack of Object.values(STATE_REGISTRY)) {
      if (pack.code === 'PA' || pack.waitingWeek === undefined) continue
      expect(pack.sources.some((s) => s.topic === 'Waiting week'), pack.code).toBe(true)
    }
  })

  it('never list the same page twice', () => {
    for (const pack of Object.values(STATE_REGISTRY)) {
      const urls = pack.sources.map((s) => s.url)
      expect(new Set(urls).size, pack.code).toBe(urls.length)
    }
  })
})

describe('Maryland while new claims are on hold', () => {
  const plan = planOn('2026-12-30', { residenceState: 'MD', primaryWorkState: 'MD' })

  it('says so with a date, and doesn’t tell anyone to file this week', () => {
    expect(plan.statePack.serviceAlert?.detail).toContain('Dec 30, 2026')
    const file = step(plan, 'md-file-online')
    expect(file.computedDueDate).toBeNull()
    expect(describeDue(file)).toBe('Check every few days')
    expect(file.officialLink?.url).toBe(plan.statePack.serviceAlert?.source.url)
    expect(when(plan, 'ms-file-now').relativeLabel).toBe('New claims are on hold')
  })

  it('still sends people who have a claim to the page where they can certify', () => {
    expect(step(plan, 'md-weekly-cert').officialLink?.url).toBe('https://unemployment.maryland.gov/')
  })

  it('doesn’t affect any other state', () => {
    const others = Object.values(STATE_REGISTRY).filter((pack) => pack.serviceAlert)
    expect(others.map((pack) => pack.code)).toEqual(['MD'])
  })
})
