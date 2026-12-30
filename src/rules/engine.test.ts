import { describe, expect, it } from 'vitest'
import {
  DEFAULT_INTAKE,
  getSkippedQuestions,
  type AnsweredIntake,
  type ClaimIntake,
  type StateCode,
} from '../types/claim'
import { findDateProblems } from './dateChecks'
import { computeStandardBaseYear } from './dateUtils'
import {
  evaluateClaimPlan,
  getDefaultFilingState,
  normalizeIntakeForFilingState,
} from './engine'
import { describeDue, getUpcomingSteps, isPressing } from './nextSteps'
import { getStatePack, STATE_REGISTRY } from './states/registry'

const at = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d, 10)
}

const LAYOFF: AnsweredIntake = {
  ...DEFAULT_INTAKE,
  hasValidId: 'yes',
  prefersDirectDeposit: 'direct_deposit',
  workAuthorization: 'citizen',
  workArrangement: 'onsite',
  employmentType: 'w2',
  weeksWorkedInBaseYear: '18_plus',
  feinStatus: 'on_w2',
  separationReason: 'layoff',
  claimStage: 'not_yet',
}

const planOn = (iso: string, intake: Partial<AnsweredIntake> = {}, override?: StateCode) =>
  evaluateClaimPlan({ ...LAYOFF, ...intake }, override ?? null, at(iso))

type Plan = ReturnType<typeof planOn>
const milestone = (plan: Plan, id: string) => plan.timeline.find((m) => m.id === id)
const action = (plan: Plan, id: string) => plan.actions.find((a) => a.id === id)
const allText = (plan: Plan) => JSON.stringify(plan)

describe('deadlines count from the filing date', () => {
  const filed = { claimStage: 'initial_submitted', claimFiledDate: '2026-12-01' } as const

  it.each(['2026-12-01', '2026-12-29', '2027-02-15'])(
    'keeps the CareerLink deadline at Dec 31 when opened on %s',
    (today) => {
      const plan = planOn(today, filed)
      expect(milestone(plan, 'ms-careerlink')?.dateLabel).toBe('Dec 31, 2026')
      expect(action(plan, 'pa-register-careerlink')?.computedDueDate).toBe('Dec 31, 2026')
    },
  )

  it('never calls the date a letter is expected a deadline', () => {
    const due = (today: string) => describeDue(action(planOn(today, filed), 'pa-review-uc-44f')!)
    expect(due('2026-12-08')).not.toMatch(/deadline/i)
    expect(due('2026-12-30')).toBe('Expect it by about Dec 8, 2026')
  })

  it('counts a single day as one', () => {
    const label = (today: string) => milestone(planOn(today, filed), 'ms-careerlink')?.relativeLabel
    expect(label('2026-12-29')).toBe('2 days remaining')
    expect(label('2026-12-30')).toBe('1 day remaining')
    expect(label('2027-01-01')).toBe('1 day past deadline!')
  })

  it('says so once the CareerLink deadline has passed', () => {
    const plan = planOn('2027-02-15', filed)
    expect(milestone(plan, 'ms-careerlink')?.status).toBe('overdue')
    const register = action(plan, 'pa-register-careerlink')!
    expect(describeDue(register)).toContain('Deadline passed')
    expect(isPressing(register)).toBe(true)
  })

  it('does not push a weekend CareerLink deadline later', () => {
    // Dec 4 + 30 days is Sunday, Jan 3.
    const plan = planOn('2026-12-10', { ...filed, claimFiledDate: '2026-12-04' })
    expect(milestone(plan, 'ms-careerlink')?.dateLabel).toBe('Jan 3, 2027')
  })

  it('keeps work-search start and base year fixed as time passes', () => {
    const early = planOn('2026-12-02', filed)
    const late = planOn('2027-02-15', filed)
    expect(milestone(early, 'ms-work-search')?.dateLabel).toBe('Dec 13, 2026')
    expect(milestone(late, 'ms-work-search')?.dateLabel).toBe('Dec 13, 2026')
    expect(milestone(late, 'ms-work-search')?.relativeLabel).toBe('In effect now')
    expect(late.baseYear.quarterLabel).toBe(early.baseYear.quarterLabel)
  })

  it.each(['', '2027-06-01'])('asks for the date instead of guessing (filed date: "%s")', (date) => {
    const plan = planOn('2026-12-29', { claimStage: 'initial_submitted', claimFiledDate: date })
    expect(plan.filing.status).toBe('date_needed')
    expect(milestone(plan, 'ms-careerlink')?.dateLabel).toBe('30 days after you filed')
    expect(action(plan, 'pa-register-careerlink')?.computedDueDate).toBeNull()
  })

  it('does not count a reopened claim’s registration from its original filing date', () => {
    const plan = planOn('2026-12-29', {
      claimStage: 'reopen_or_additional',
      claimFiledDate: '2026-05-04',
    })
    expect(milestone(plan, 'ms-careerlink')?.status).toBe('ongoing')
    expect(action(plan, 'pa-register-careerlink')?.computedDueDate).toBeNull()
  })

  it('never sets the target filing date after Saturday', () => {
    // Friday, Jan 1. Two days later is a new claim week.
    const plan = planOn('2027-01-01')
    expect(action(plan, 'pa-file-initial-online')?.computedDueDate).toBe('Jan 2, 2027')
  })
})

describe('filing state follows where the work was done', () => {
  it('sends a PA resident working from home for a NY company to PA', () => {
    const { routing } = planOn('2026-12-29', {
      primaryWorkState: 'NY',
      workArrangement: 'remote_different_state',
    })
    expect(routing.recommendedState).toBe('PA')
    expect(routing.headline).toContain('Pennsylvania')
    expect(routing.recommendCombinedWageClaim).toBe(false)
  })

  it('gives the intake form the same filing state as the plan', () => {
    const arrangements = [
      'onsite',
      'remote_same_state',
      'remote_different_state',
      'commuted_across_border',
    ] as const
    for (const workArrangement of arrangements) {
      const intake = { ...LAYOFF, primaryWorkState: 'NY' as const, workArrangement }
      expect(getDefaultFilingState(intake)).toBe(
        planOn('2026-12-29', intake).routing.recommendedState,
      )
    }
  })

  it('sends a PA resident commuting to NJ to NJ', () => {
    const { routing } = planOn('2026-12-29', {
      primaryWorkState: 'NJ',
      workArrangement: 'commuted_across_border',
    })
    expect(routing.recommendedState).toBe('NJ')
  })

  it('never presents W-2 Box 15 as the unemployment tax state', () => {
    for (const workArrangement of ['commuted_across_border', 'remote_different_state'] as const) {
      const notes = planOn('2026-12-29', { primaryWorkState: 'NJ', workArrangement }).routing
        .interstateNotes
      expect(notes.join(' ')).toContain('Don’t rely on Box 15')
      expect(notes.join(' ')).not.toMatch(/check Box 15/i)
    }
  })

  it('only offers and honors states with wages behind them', () => {
    const commuter = { primaryWorkState: 'NJ', workArrangement: 'commuted_across_border' } as const
    const plan = planOn('2026-12-29', commuter, 'PA')
    expect(plan.routing.filingStateOptions).toEqual(['NJ'])
    expect(plan.routing.recommendedState).toBe('NJ')
  })

  it('still honors a valid override on a multi-state claim', () => {
    const plan = planOn('2026-12-29', { otherWorkStates: ['NJ'] }, 'NJ')
    expect(plan.routing.recommendedState).toBe('NJ')
    expect(plan.routing.defaultState).toBe('PA')
  })
})

describe('states other than PA', () => {
  const nj = { primaryWorkState: 'NJ', workArrangement: 'commuted_across_border' } as const

  it('gives someone appealing in NJ an appeal deadline, not a new claim', () => {
    const plan = planOn('2026-12-29', {
      ...nj,
      claimStage: 'appealing',
      claimFiledDate: '2026-12-01',
      determinationDate: '2026-12-18',
    })
    expect(action(plan, 'nj-file-online')).toBeUndefined()
    expect(action(plan, 'nj-file-appeal')?.computedDueDate).toBe('Jan 8, 2027')
    expect(milestone(plan, 'ms-appeal-deadline')?.dateLabel).toBe('Jan 8, 2027')
  })

  it('points to the notice when we have no verified appeal window', () => {
    const plan = planOn('2026-12-29', {
      primaryWorkState: 'OTHER',
      claimStage: 'got_determination',
      determinationDate: '2026-12-18',
    })
    expect(getStatePack('OTHER').appealDays).toBeUndefined()
    expect(milestone(plan, 'ms-appeal-deadline')).toBeUndefined()
    expect(milestone(plan, 'ms-appeal-generic')?.dateLabel).toBe('Check your notice today')
  })

  it.each([
    ['not_yet', 'nj-file-online'],
    ['reopen_or_additional', 'nj-reopen-claim'],
    ['got_determination', 'nj-file-appeal'],
    ['appealing', 'nj-file-appeal'],
  ] as const)('shows only the main step for stage %s', (claimStage, expected) => {
    const ids = planOn('2026-12-29', { ...nj, claimStage }).actions.map((a) => a.id)
    const mainSteps = ['nj-file-online', 'nj-reopen-claim', 'nj-file-appeal']
    expect(ids.filter((id) => mainSteps.includes(id))).toEqual([expected])
  })

  it('does not apply PA wording or PA date rules', () => {
    const plan = planOn('2026-12-29', {
      ...nj,
      residenceState: 'NJ',
      claimStage: 'initial_submitted',
      claimFiledDate: '2026-12-01',
      receivingSeverance: 'under_threshold',
      needsBackdate: 'unsure',
    })
    expect(JSON.stringify([plan.phoneKit, plan.timeline])).not.toMatch(/\bPA\b|CareerLink/)
    expect(milestone(plan, 'ms-work-search')).toBeUndefined()
    expect(milestone(plan, 'ms-first-cert')?.dateLabel).toBe('See your confirmation')
  })
})

describe('PA appeals', () => {
  it('moves a weekend deadline to Monday', () => {
    // Dec 19 + 21 days is Saturday, Jan 9.
    const plan = planOn('2026-12-29', {
      claimStage: 'got_determination',
      determinationDate: '2026-12-19',
    })
    expect(milestone(plan, 'ms-appeal-deadline')?.dateLabel).toBe('Jan 11, 2027')
  })

  it('ignores a leftover determination date once the stage changes', () => {
    const plan = planOn('2026-12-29', { claimStage: 'not_yet', determinationDate: '2026-12-18' })
    expect(plan.timeline.some((m) => m.id.startsWith('ms-appeal'))).toBe(false)
  })
})

describe('PA contact details and CareerLink advice', () => {
  it('uses the current virtual assistant number everywhere', () => {
    const text = allText(planOn('2026-12-29', { feinStatus: 'no_unsure' }))
    expect(text).toContain('1-833-755-0882')
    expect(text).not.toContain('978-1295')
  })

  it('tells people who commute into PA to use CareerLink, matching their checklist', () => {
    const plan = planOn('2026-12-29', {
      residenceState: 'NJ',
      primaryWorkState: 'PA',
      workArrangement: 'commuted_across_border',
    })
    expect(action(plan, 'pa-register-careerlink')).toBeDefined()
    expect(plan.routing.liableVsAgentNote).toContain('requires you to register on PA CareerLink')
    expect(plan.routing.liableVsAgentNote).not.toContain('instead of PA CareerLink')
  })
})

describe('PA severance threshold', () => {
  const threshold = (iso: string) => getStatePack('PA').getSeveranceThreshold!(at(iso))

  it('changes with the benefit year', () => {
    expect(threshold('2026-12-27')).toEqual({ amount: 28153.63, isOutdated: false })
    expect(threshold('2027-01-03')).toEqual({ amount: 29053.44, isOutdated: false })
  })

  it('admits when it has no figure for the year', () => {
    expect(threshold('2028-01-02').isOutdated).toBe(true)
    expect(threshold('2025-12-28').isOutdated).toBe(true)
  })
})

describe('claim-week dates', () => {
  const certification = (iso: string, intake: Partial<AnsweredIntake> = {}) => {
    const plan = planOn(iso, intake)
    const { title, dateLabel, relativeLabel, detail } = milestone(plan, 'ms-first-cert')!
    const due = describeDue(action(plan, 'pa-weekly-certification')!)
    return { title, dateLabel, relativeLabel, detail, due }
  }
  const filed = (claimFiledDate: string) =>
    ({ claimStage: 'initial_submitted', claimFiledDate }) as const

  it('opens the first PA certification on the first Sunday after filing, like the handbook', () => {
    // The handbook's example: file on Monday the 3rd, certify from Sunday the 9th to Saturday the 15th.
    const before = certification('2026-08-05', filed('2026-08-03'))
    expect(before.due).toBe('Opens in 4 days (Aug 9, 2026)')
    expect(before.dateLabel).toBe('Aug 9, 2026')

    for (const day of ['2026-08-09', '2026-08-12', '2026-08-15']) {
      const open = certification(day, filed('2026-08-03'))
      expect(open.title).toContain('First Weekly Certification')
      expect(open.due).toBe('Open now. File it by Saturday (Aug 15, 2026)')
      expect(open.detail).toContain('11 PM on Saturday, Aug 15, 2026')
    }
  })

  it('says PA’s own pages disagree about the first certification', () => {
    expect(certification('2026-12-29').detail).toMatch(/confirmation.*first Sunday.*second/)
  })

  it('never hides a certification that can still be filed', () => {
    const later = certification('2027-02-15', filed('2026-12-01'))
    expect(later.title).toBe('Weekly Certification for Last Week')
    expect(later.dateLabel).toBe('By Feb 20, 2027')
    expect(later.relativeLabel).toBe('Open now')
    expect(later.detail).toContain('The next one opens on Feb 21, 2027')
  })

  it.each([
    ['2026-12-29', 'Jan 3, 2027'],
    ['2027-01-03', 'Jan 10, 2027'],
  ])('waits a week to certify after reopening on %s', (today, expected) => {
    const reopened = certification(today, {
      claimStage: 'reopen_or_additional',
      claimFiledDate: '2026-06-01',
    })
    expect(reopened.dateLabel).toBe(expected)
    expect(reopened.title).toBe('Next Weekly Certification')
  })

  it.each([
    ['2026-12-31', 'Q3 2025 – Q2 2026'],
    ['2027-01-01', 'Q3 2025 – Q2 2026'],
    ['2027-01-02', 'Q3 2025 – Q2 2026'],
    ['2027-01-03', 'Q4 2025 – Q3 2026'],
  ])('uses the claim week’s quarter for the base year when filing on %s', (iso, expected) => {
    expect(computeStandardBaseYear(at(iso)).quarterLabel).toBe(expected)
  })
})

describe('every question on the form counts', () => {
  // [question, an answer, other answers that question needs first]
  const cases: Array<[keyof AnsweredIntake, unknown, Partial<AnsweredIntake>?]> = [
    ['residenceState', 'NJ'],
    ['county', 'Bucks'],
    ['preferredLanguage', 'es'],
    ['preferredLanguage', 'other'],
    ['hasValidId', 'expired_or_missing'],
    ['prefersDirectDeposit', 'debit_card'],
    ['workAuthorization', 'work_authorized'],
    ['workAuthorization', 'unsure'],
    ['primaryWorkState', 'NJ'],
    ['otherWorkStates', ['NJ']],
    ['workArrangement', 'remote_different_state'],
    ['employmentType', 'federal'],
    ['employmentType', 'unsure'],
    ['weeksWorkedInBaseYear', 'under_18'],
    ['currentlyWorkingPartTime', true],
    ['unionMember', true],
    ['expectingWrittenRecall', true],
    ['workedForSchool', true],
    ['companyName', 'Acme'],
    ['companyLocation', 'Erie, PA'],
    ['jobTitle', 'Welder'],
    ['startDate', '2024-03-04'],
    ['lastDayWorked', '2026-12-18'],
    ['feinStatus', 'no_unsure'],
    ['multipleEmployersLast18Months', true],
    ['separationReason', 'quit_personal'],
    ['receivingSeverance', 'over_threshold'],
    ['severanceFormat', 'lump_sum', { receivingSeverance: 'unsure' }],
    ['receivingPtoPayout', true],
    ['receivingPension', true],
    ['receivingWorkersComp', true],
    ['hasSeparationNotice', true, { separationReason: 'unsure' }],
    ['claimStage', 'appealing'],
    ['claimFiledDate', '2026-12-01', { claimStage: 'initial_submitted' }],
    ['determinationDate', '2026-12-18', { claimStage: 'got_determination' }],
    ['overpaymentStatus', 'non_fault'],
    ['needsBackdate', 'yes'],
    ['backdateTargetDate', '2026-12-06', { needsBackdate: 'yes' }],
  ]

  it.each(cases)('%s (%s) changes the plan', (field, value, setup = {}) => {
    const before = allText(planOn('2026-12-29', setup))
    expect(allText(planOn('2026-12-29', { ...setup, [field]: value }))).not.toBe(before)
  })

  it('gives Spanish speakers PA’s Spanish certification line', () => {
    const kit = planOn('2026-12-29', { preferredLanguage: 'es' }).phoneKit
    expect(kit.spanishCertificationPhone).toBe('1-877-888-8104')
    expect(kit.scriptPoints[0]).toContain('intérprete')
    expect(planOn('2026-12-29').phoneKit.spanishCertificationPhone).toBeUndefined()
  })
})

const STAGES = [
  'not_yet',
  'reopen_or_additional',
  'initial_submitted',
  'got_determination',
  'appealing',
] as const

describe('the soonest deadline comes first', () => {
  const decided = {
    claimStage: 'got_determination',
    claimFiledDate: '2026-12-01',
    determinationDate: '2026-12-09',
  } as const

  it('puts an appeal due tomorrow ahead of everything else', () => {
    const plan = planOn('2026-12-29', decided)
    expect(plan.actions[0].id).toBe('pa-appeal-deadline-21')
    expect(describeDue(plan.actions[0])).toBe('Due tomorrow (Dec 30, 2026)')
    expect(isPressing(plan.actions[0])).toBe(true)
  })

  it('puts an appeal we can’t date first, because it could be due today', () => {
    const plan = planOn('2026-12-29', { ...decided, determinationDate: '' })
    expect(plan.actions[0].id).toBe('pa-appeal-deadline-21')
    expect(describeDue(plan.actions[0])).toContain('Check your notice')
    const other = planOn('2026-12-29', { ...decided, primaryWorkState: 'OTHER' })
    expect(other.actions[0].id).toBe('other-file-appeal')
    expect(describeDue(other.actions[0])).toContain('Check your notice')
  })

  it.each(STAGES)('sorts dates within each priority, never across them (%s)', (claimStage) => {
    const { actions } = planOn('2026-12-29', { ...decided, claimStage })
    const rank = ['critical', 'high', 'recommended', 'conditional']
    for (let i = 1; i < actions.length; i++) {
      const [a, b] = [actions[i - 1], actions[i]]
      expect(rank.indexOf(a.priority)).toBeLessThanOrEqual(rank.indexOf(b.priority))
      if (a.priority === b.priority && !a.deadlineOnNotice) {
        expect(a.dueInDays ?? Infinity).toBeLessThanOrEqual(b.dueInDays ?? Infinity)
      }
    }
  })

  it('drops finished steps from what’s next, but never the next certification', () => {
    const { actions } = planOn('2026-12-29', decided)
    const ids = (done: string[]) => getUpcomingSteps(actions, done).map((a) => a.id)
    expect(ids([])).toEqual([
      'pa-appeal-deadline-21',
      'pa-register-careerlink',
      'pa-weekly-certification',
    ])
    expect(ids(actions.map((a) => a.id))).toEqual(['pa-weekly-certification'])
  })

  it.each([
    ['2026-12-23', 'Due in 7 days (Dec 30, 2026)', true],
    ['2026-12-22', 'Due in 8 days (Dec 30, 2026)', false],
    ['2026-12-30', 'Due today (Dec 30, 2026)', true],
    ['2026-12-31', 'Deadline passed 1 day ago (Dec 30, 2026)', true],
  ])('says how long is left on %s', (today, expected, pressing) => {
    const appeal = action(planOn(today, decided), 'pa-appeal-deadline-21')!
    expect(describeDue(appeal)).toBe(expected)
    expect(isPressing(appeal)).toBe(pressing)
  })

  it('doesn’t call a target or a certification a deadline', () => {
    const plan = planOn('2026-12-29')
    expect(describeDue(action(plan, 'pa-file-initial-online')!)).toBe('Do this by Dec 31, 2026')
    expect(describeDue(action(plan, 'pa-weekly-certification')!)).toBe('Opens in 5 days (Jan 3, 2027)')
  })
})

describe('the plan fits where the person is in the process', () => {
  const on = (claimStage: (typeof STAGES)[number], more: Partial<AnsweredIntake> = {}) =>
    planOn('2026-12-29', {
      claimStage,
      claimFiledDate: '2026-12-01',
      determinationDate: '2026-12-18',
      separationReason: 'fired_unsatisfactory_performance',
      ...more,
    })
  const essentials = (plan: Plan) =>
    plan.documents.filter((d) => d.requirement === 'essential').map((d) => d.id)

  it.each([
    ['not_yet', 'File in Pennsylvania'],
    ['reopen_or_additional', 'Reopen your Pennsylvania claim'],
    ['initial_submitted', 'Your Pennsylvania claim is filed'],
    ['got_determination', 'Appeal by Jan 8, 2027'],
    ['appealing', 'Keep your appeal on track'],
  ] as const)('opens a %s plan with the right message', (stage, expected) => {
    expect(on(stage).intro.headline).toContain(expected)
  })

  it.each(Object.keys(STATE_REGISTRY) as StateCode[])(
    'never tells someone who already filed in %s to file',
    (code) => {
      for (const stage of STAGES.filter((s) => s !== 'not_yet')) {
        const { headline } = on(stage, { residenceState: code, primaryWorkState: code }).intro
        expect(headline).not.toMatch(/^(File|You’ll generally file)/)
      }
    },
  )

  it('is honest when the appeal deadline has passed', () => {
    const { intro } = on('got_determination', { determinationDate: '2026-12-03' })
    expect(intro.headline).toBe('Your appeal deadline was Dec 24, 2026')
    expect(intro.explanation).toContain('contact PA UC today')
    // Someone already waiting on a hearing hasn't missed anything, so don't lead with it.
    expect(on('appealing', { determinationDate: '2026-12-03' }).intro.headline).toBe(
      'Keep your appeal on track',
    )
  })

  it('asks for appeal paperwork after a decision, not filing paperwork', () => {
    const filingOnly = ['doc-gov-id', 'doc-ssn-card', 'doc-employer-list', 'doc-fein', 'doc-bank-info']
    expect(on('not_yet').documents.map((d) => d.id)).toEqual(expect.arrayContaining(filingOnly))
    for (const stage of ['got_determination', 'appealing'] as const) {
      const plan = on(stage)
      expect(essentials(plan)).toEqual(['doc-determination-notice', 'doc-evidence-quit-fired'])
      expect(plan.documents.filter((d) => filingOnly.includes(d.id))).toEqual([])
    }
    expect(essentials(on('appealing', { primaryWorkState: 'NJ' }))).toEqual(['nj-doc-notice'])
  })

  it('says which state it assumed when a filed claim involves more than one', () => {
    const notes = on('initial_submitted', { otherWorkStates: ['NJ'] }).intro.notes.join(' ')
    expect(notes).toContain('assumed your claim is with PA UC')
    expect(on('initial_submitted').intro.notes).toEqual([])
  })
})

describe('impossible dates', () => {
  const problems = (intake: Partial<ClaimIntake>) =>
    findDateProblems({ ...LAYOFF, ...intake }, at('2026-12-29'))
  const decided = { claimStage: 'got_determination', claimFiledDate: '2026-12-01' } as const

  it.each([
    ['a notice dated in the future', { ...decided, determinationDate: '2027-06-01' }, 'determinationDate'],
    ['a notice from before the claim', { ...decided, determinationDate: '2026-11-20' }, 'determinationDate'],
    ['a filing date in the future', { ...decided, claimFiledDate: '2026-12-30' }, 'claimFiledDate'],
    ['a start date in the future', { startDate: '2027-01-04' }, 'startDate'],
    ['a last day before the start date', { startDate: '2024-05-01', lastDayWorked: '2024-04-30' }, 'lastDayWorked'],
    ['a last day years away', { lastDayWorked: '2062-12-18' }, 'lastDayWorked'],
    ['a half-typed year', { startDate: '0202-05-01' }, 'startDate'],
    ['backdating to the future', { needsBackdate: 'yes', backdateTargetDate: '2027-01-10' }, 'backdateTargetDate'],
  ] as const)('catches %s', (_name, intake, field) => {
    expect(Object.keys(problems(intake))).toEqual([field])
  })

  it.each([
    ['blank dates', {}],
    ['a decision today', { ...decided, determinationDate: '2026-12-29' }],
    ['a decision the day they filed', { ...decided, determinationDate: '2026-12-01' }],
    ['a layoff announced early', { startDate: '2024-05-01', lastDayWorked: '2027-01-29' }],
    ['leftover dates the form no longer asks about', { determinationDate: '2027-06-01', backdateTargetDate: '2027-06-01' }],
  ] as const)('allows %s', (_name, intake) => {
    expect(problems(intake)).toEqual({})
  })

  it('never counts a deadline from one', () => {
    const plan = planOn('2026-12-29', { ...decided, determinationDate: '2027-06-01' })
    expect(action(plan, 'pa-appeal-deadline-21')?.computedDueDate).toBeNull()
    expect(milestone(plan, 'ms-appeal-deadline')).toBeUndefined()
    expect(allText(plan)).not.toContain('Jun 22, 2027')
  })
})

describe('skipped questions', () => {
  const answered = { separationReason: 'layoff', claimStage: 'not_yet' } as const
  const skippedAll: AnsweredIntake = { ...DEFAULT_INTAKE, ...answered }

  it('start blank, so nothing looks answered', () => {
    expect(getSkippedQuestions(DEFAULT_INTAKE)).toEqual([
      'hasValidId',
      'prefersDirectDeposit',
      'workAuthorization',
      'employmentType',
      'weeksWorkedInBaseYear',
      'workArrangement',
      'feinStatus',
    ])
    expect(getSkippedQuestions(LAYOFF)).toEqual([])
  })

  it('count as “not sure”', () => {
    const unsure: AnsweredIntake = {
      ...skippedAll,
      hasValidId: 'unsure',
      prefersDirectDeposit: 'unsure',
      workAuthorization: 'unsure',
      employmentType: 'unsure',
      weeksWorkedInBaseYear: 'unsure',
      workArrangement: 'onsite',
      feinStatus: 'no_unsure',
    }
    expect(evaluateClaimPlan(skippedAll, null, at('2026-12-29'))).toEqual(
      evaluateClaimPlan(unsure, null, at('2026-12-29')),
    )
  })

  it('never present work papers as essential to someone who didn’t say they need them', () => {
    const workPapers = (intake: AnsweredIntake) =>
      evaluateClaimPlan(intake, null, at('2026-12-29'))
        .documents.filter((d) => d.id.startsWith('doc-work-auth'))
        .map((d) => d.requirement)
    expect(workPapers(skippedAll)).toEqual(['if_applicable'])
    expect(workPapers({ ...skippedAll, workAuthorization: 'work_authorized' })).toEqual(['essential'])
    expect(workPapers({ ...skippedAll, workAuthorization: 'citizen' })).toEqual([])
  })
})

describe('every state and stage', () => {
  it.each(Object.keys(STATE_REGISTRY) as StateCode[])('builds a clean plan for %s', (code) => {
    for (const claimStage of STAGES) {
      const plan = planOn('2026-12-29', { residenceState: code, primaryWorkState: code, claimStage })
      expect(plan.actions.length).toBeGreaterThan(0)
      expect(allText(plan)).not.toMatch(/undefined|NaN|Invalid Date/)
      expect(allText(plan)).not.toMatch(/routing mode|rule ?pack|architecture|pluggable|\.ts\b/i)
      const labels = plan.phoneKit.summaryLines.map((l) => l.label)
      expect(new Set(labels).size).toBe(labels.length)
      const ids = plan.timeline.map((m) => m.id)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
})

describe('regression tests for bug fixes', () => {
  it('normalizes PA severance threshold choices to "unsure" when switching to a state without a threshold', () => {
    const njIntake = normalizeIntakeForFilingState({
      ...LAYOFF,
      residenceState: 'NJ',
      primaryWorkState: 'NJ',
      receivingSeverance: 'over_threshold',
    })
    expect(njIntake.receivingSeverance).toBe('unsure')

    const paIntake = normalizeIntakeForFilingState({
      ...LAYOFF,
      residenceState: 'PA',
      primaryWorkState: 'PA',
      receivingSeverance: 'over_threshold',
    })
    expect(paIntake.receivingSeverance).toBe('over_threshold')
  })

  it('surfaces date problems for invalid date pairs so ActionPlanView can warn instead of silently ignoring', () => {
    const problems = findDateProblems(
      {
        ...LAYOFF,
        startDate: '2026-12-20',
        lastDayWorked: '2026-12-10',
        claimStage: 'got_determination',
        claimFiledDate: '2026-12-20',
        determinationDate: '2026-12-15',
      },
      at('2026-12-29'),
    )
    expect(problems.lastDayWorked).toBeDefined()
    expect(problems.determinationDate).toBeDefined()
  })
})
