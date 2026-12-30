import { describe, expect, it } from 'vitest'
import { evaluateClaimPlan } from '../rules/engine'
import { DEFAULT_INTAKE, type AnsweredIntake } from '../types/claim'
import { drawPdf } from './drawPdf'
import { canShowInPdf, toPdfText } from './pdfText'
import { buildPlanDocument, type Block } from './planDocument'

const TODAY = new Date(2026, 11, 30, 10)

function copyFor(
  answers: Partial<AnsweredIntake>,
  { completed = [] as string[], today = TODAY } = {},
) {
  const intake = {
    ...DEFAULT_INTAKE,
    separationReason: 'layoff',
    claimStage: 'initial_submitted',
    claimFiledDate: '2026-12-01',
    ...answers,
  } as AnsweredIntake
  return {
    plan: evaluateClaimPlan(intake, null, today),
    intake,
    completedActionIds: completed,
    checkedDocumentIds: [],
  }
}

const allText = (blocks: Block[]) =>
  blocks
    .flatMap((block) =>
      block.kind === 'fact'
        ? [block.label, block.value]
        : block.kind === 'list'
          ? block.items
          : [block.text],
    )
    .join('\n')

/** Plans that between them use most of the rules. */
const SITUATIONS: Array<[string, Partial<AnsweredIntake>]> = [
  ['a new claim', { claimStage: 'not_yet', claimFiledDate: '' }],
  ['a claim with no filing date', { claimFiledDate: '' }],
  ['a reopened claim', { claimStage: 'reopen_or_additional' }],
  ['an appeal', { claimStage: 'appealing', determinationDate: '2026-12-21' }],
  ['a decision with no date', { claimStage: 'got_determination' }],
  [
    'nearly everything at once',
    {
      claimStage: 'got_determination',
      determinationDate: '2026-12-21',
      separationReason: 'quit_work_conditions',
      preferredLanguage: 'es',
      otherWorkStates: ['NJ', 'NY'],
      receivingSeverance: 'over_threshold',
      receivingPension: true,
      receivingPtoPayout: true,
      receivingWorkersComp: true,
      overpaymentStatus: 'non_fault',
      needsBackdate: 'yes',
      backdateTargetDate: '2026-11-15',
      employmentType: 'federal',
    },
  ],
  ['New Jersey', { residenceState: 'NJ', primaryWorkState: 'NJ' }],
  ['a state we don’t list', { residenceState: 'OTHER', primaryWorkState: 'OTHER' }],
]

describe.each(SITUATIONS)('the PDF for %s', (_, answers) => {
  const copy = copyFor(answers)
  const blocks = buildPlanDocument(copy)
  const text = allText(blocks)

  it('has everything the plan shows on screen', () => {
    const { plan } = copy
    const expected = [
      plan.intro.headline,
      ...plan.intro.notes,
      ...plan.actions.flatMap((a) => [a.title, a.summary, ...(a.substeps ?? []), ...(a.phoneScript ?? [])]),
      ...plan.actions
        .flatMap((a) => a.troubles)
        .flatMap((t) => [t.problem, t.fix, ...(t.source ? [t.source.label] : [])]),
      ...plan.eligibilityFlags.flatMap((f) => [f.title, f.detail, f.tip]),
      ...plan.timeline.flatMap((m) => [m.title, m.dateLabel, m.detail]),
      ...plan.documents.flatMap((d) => [d.label, d.whyNeeded, d.whereToFind]),
      ...plan.phoneKit.summaryLines.map((line) => line.value),
      ...plan.phoneKit.scriptPoints,
      ...plan.phoneKit.questionsToAsk,
      plan.phoneKit.primaryNumber,
    ]
    for (const piece of expected) expect(text).toContain(piece)
  })

  it('only uses characters the PDF can show', () => {
    for (const line of text.split('\n')) expect(canShowInPdf(line), line).toBe(true)
  })

  it('never doubles up punctuation', () => {
    const late = allText(buildPlanDocument(copyFor(answers, { today: new Date(2027, 5, 1) })))
    expect(`${text}\n${late}`).not.toMatch(/[!?]\.|[^.]\.\.(?!\.)/)
  })

  it('draws without errors', () => {
    const pdf = atob(drawPdf(blocks))
    expect(pdf.startsWith('%PDF-')).toBe(true)
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true)
  })
})

describe('the PDF', () => {
  it('shortens steps that are done, but not ones that come around again', () => {
    const copy = copyFor({}, { completed: ['pa-register-careerlink', 'pa-weekly-certification'] })
    const text = allText(buildPlanDocument(copy))
    const step = (id: string) => copy.plan.actions.find((a) => a.id === id)!
    expect(text).toContain(step('pa-register-careerlink').title)
    expect(text).not.toContain(step('pa-register-careerlink').whyItMatters)
    expect(text).toContain(step('pa-weekly-certification').whyItMatters)
  })

  it('keeps the help for steps that are done, because problems can show up later', () => {
    const { plan, ...rest } = copyFor({}, { completed: ['pa-register-careerlink'] })
    const text = allText(buildPlanDocument({ plan, ...rest }))
    const step = plan.actions.find((a) => a.id === 'pa-register-careerlink')!
    for (const { problem, fix } of step.troubles) {
      expect(text).toContain(problem)
      expect(text).toContain(fix)
    }
  })

  it('says when the rules are out of date', () => {
    const text = (today: Date) => allText(buildPlanDocument(copyFor({}, { today })))
    expect(text(TODAY)).not.toContain('out of date')
    expect(text(new Date(2028, 1, 1))).toContain('These rules may be out of date')
  })

  it('handles names in any alphabet', () => {
    const text = (answers: Partial<AnsweredIntake>) =>
      allText(buildPlanDocument(copyFor(answers)))
    expect(text({ firstName: 'José' })).toContain('José’s ClaimPath plan')
    expect(text({ firstName: 'Đức' })).toContain('Duc’s ClaimPath plan')
    expect(text({ firstName: '小明' })).toMatch(/^ClaimPath plan$/m)
    const chinese = text({ companyName: '長城餐廳' })
    expect(chinese).toContain('Open ClaimPath to see this')
    expect(canShowInPdf(chinese)).toBe(true)
  })
})

it('keeps accents the PDF has, and drops the rest', () => {
  expect(toPdfText('Peña, Nguyễn, Łódź')).toBe('Peña, Nguyen, Lódz')
})
