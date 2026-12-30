import { findDateProblems } from '../rules/dateChecks'
import { formatCompactDate } from '../rules/dateUtils'
import { areRulesOutOfDate, formatMonth } from '../rules/freshness'
import { describeDue, getUpcomingSteps } from '../rules/nextSteps'
import { DOCUMENT_GROUPS, getPlanTerms, groupFlags, STEP_GROUPS } from '../rules/planGroups'
import type { ActionPlan, ResolvedAction, SourceCitation } from '../rules/schema'
import { getSkippedQuestions, type ClaimIntake } from '../types/claim'
import { canShowInPdf, toPdfText } from './pdfText'

/** One piece of the PDF, in reading order. `drawPdf.ts` decides how each kind looks. */
export type Block =
  | { kind: 'title' | 'section' | 'group' | 'item' | 'text' | 'strong' | 'small'; text: string }
  /** Introduces the list after it. */
  | { kind: 'lead'; text: string }
  | { kind: 'link'; text: string; url: string }
  | { kind: 'list'; items: string[]; isNumbered: boolean }
  | { kind: 'check'; text: string; isDone: boolean }
  | { kind: 'fact'; label: string; value: string }
  /** A table to write calls in, with a reminder above it. */
  | { kind: 'callLog'; text: string }

export interface PlanCopy {
  plan: ActionPlan
  intake: ClaimIntake
  completedActionIds: readonly string[]
  checkedDocumentIds: readonly string[]
}

const text = (value: string): Block => ({ kind: 'text', text: value })
const bullets = (items: string[]): Block => ({ kind: 'list', items, isNumbered: false })
const numbered = (items: string[]): Block => ({ kind: 'list', items, isNumbered: true })

const TROUBLE_TITLE = 'If something goes wrong'

/** Some labels already end with "!". */
const endSentence = (value: string) => (/[.!?]$/.test(value) ? value : `${value}.`)

function source(citation: SourceCitation | undefined): Block[] {
  if (!citation) return []
  return [{ kind: 'link', text: `Official source: ${citation.label}`, url: citation.url }]
}

/** Names and places people typed can use letters that a PDF's fonts don't have. */
function typedByPerson(value: string): string {
  const shown = toPdfText(value)
  return canShowInPdf(shown) ? shown : 'Open ClaimPath to see this'
}

function openingBlocks({ plan, intake, completedActionIds }: PlanCopy, today: Date): Block[] {
  const { statePack, intro, routing } = plan
  const name = toPdfText(intake.firstName.trim())
  const upcoming = getUpcomingSteps(plan.actions, completedActionIds).slice(0, 4)
  const dateProblem = Object.values(findDateProblems(intake, today))[0]
  const skipped = getSkippedQuestions(intake).length
  const stateNotes = [...intro.notes, routing.liableVsAgentNote].filter((note) => note !== undefined)

  return [
    {
      kind: 'title',
      text: name && canShowInPdf(name) ? `${name}’s ClaimPath plan` : 'ClaimPath plan',
    },
    {
      kind: 'small',
      text: `${statePack.name}. Made ${formatCompactDate(today)}. ClaimPath is an independent guide, not a government agency.`,
    },
    ...(areRulesOutOfDate(statePack, today)
      ? [
          {
            kind: 'strong',
            text: `These rules may be out of date. We last checked them in ${formatMonth(statePack.lastVerifiedDate)}. Check anything important on the official site.`,
          } as const,
        ]
      : []),
    ...(statePack.serviceAlert
      ? [
          { kind: 'group', text: statePack.serviceAlert.title } as const,
          text(statePack.serviceAlert.detail),
          ...source(statePack.serviceAlert.source),
        ]
      : []),
    { kind: 'section', text: intro.headline },
    text(intro.explanation),
    ...(routing.hasFullRulesForRecommended
      ? []
      : [text('We only cover the basics for this state. Check the details on the official site.')]),
    ...(dateProblem ? [text(`One of the dates couldn’t be used. ${dateProblem}`)] : []),
    ...(skipped > 0
      ? [
          text(
            `Questions skipped: ${skipped}. We treated them as “not sure”, so some steps may not fit.`,
          ),
        ]
      : []),
    ...(upcoming.length > 0
      ? [
          { kind: 'group', text: 'Do these first' } as const,
          ...upcoming.map(
            (step): Block => ({
              kind: 'fact',
              label: describeDue(step),
              value: step.dueName ?? step.title,
            }),
          ),
        ]
      : []),
    ...(stateNotes.length > 0
      ? [{ kind: 'group', text: 'Is this the right state?' } as const, ...stateNotes.map(text)]
      : []),
  ]
}

function stepBlocks(step: ResolvedAction, isDone: boolean): Block[] {
  const heading: Block = { kind: 'check', text: step.title, isDone }
  // A step that comes around again still matters after it's checked off.
  if (isDone && !step.recurs) return [heading]
  return [
    heading,
    { kind: 'strong', text: describeDue(step) },
    text(step.summary),
    ...(step.officialLink
      ? [{ kind: 'link', text: step.officialLink.label, url: step.officialLink.url } as const]
      : []),
    ...(step.phoneInfo
      ? [
          text(
            [`${step.phoneInfo.label}: ${step.phoneInfo.number}`, step.phoneInfo.hours]
              .filter(Boolean)
              .join('. '),
          ),
        ]
      : []),
    ...(step.substeps?.length ? [{ kind: 'lead', text: 'How to do it:' } as const, numbered(step.substeps)] : []),
    ...(step.phoneScript?.length ? [{ kind: 'lead', text: 'What to say:' } as const, bullets(step.phoneScript)] : []),
    text(`Why it matters: ${step.whyItMatters}`),
    ...(step.formCode ? [text(`Form: ${step.formCode}`)] : []),
    ...source(step.source),
  ]
}

/**
 * Kept apart from the steps so the checklist stays short. Steps that are done are here too,
 * because problems often show up afterwards.
 */
function troubleBlocks({ actions }: ActionPlan): Block[] {
  return [
    { kind: 'section', text: TROUBLE_TITLE },
    ...actions.flatMap(({ title, troubles }): Block[] => {
      const sources = troubles.flatMap((trouble) => trouble.source ?? [])
      return [
        { kind: 'group', text: title },
        ...troubles.flatMap(({ problem, fix }): Block[] => [
          { kind: 'item', text: problem },
          text(fix),
        ]),
        ...[...new Set(sources)].flatMap(source),
      ]
    }),
  ]
}

function dateBlocks({ plan, completedActionIds }: PlanCopy): Block[] {
  const { filing, baseYear } = plan
  const countedFrom =
    filing.status === 'not_filed'
      ? `These dates assume the claim is filed on ${filing.date ? formatCompactDate(filing.date) : 'the day this was made'}. They move if it’s filed later.`
      : filing.date
        ? `Counted from the date the claim was filed (${formatCompactDate(filing.date)}).`
        : 'Some dates are missing because the filing date wasn’t entered.'
  return [
    { kind: 'section', text: 'Dates' },
    text(`${countedFrom} If a date on an official notice is different, follow the notice.`),
    ...plan.timeline.flatMap((ms): Block[] => {
      const isDone = ms.actionId !== undefined && completedActionIds.includes(ms.actionId)
      return [
        { kind: 'item', text: `${ms.dateLabel}: ${ms.title}` },
        text(`${isDone ? 'Done.' : endSentence(ms.relativeLabel)} ${ms.detail}`),
      ]
    }),
    ...(filing.status === 'date_needed'
      ? []
      : [
          { kind: 'item', text: `Estimated base year: ${baseYear.quarterLabel}` } as const,
          text(
            `${baseYear.startDateLabel} to ${baseYear.endDateLabel}. This is usually the period of wages a claim is based on.`,
          ),
        ]),
  ]
}

function callBlocks({ phoneKit }: ActionPlan): Block[] {
  const lines = [
    { label: 'Call', number: phoneKit.primaryNumber },
    { label: 'Hours', number: phoneKit.hours },
    phoneKit.automatedOption,
    phoneKit.spanishCertificationPhone && {
      label: 'Español (weekly certifications)',
      number: phoneKit.spanishCertificationPhone,
    },
    phoneKit.virtualAssistant && {
      label: 'Automated virtual assistant',
      number: phoneKit.virtualAssistant,
    },
  ]
  return [
    { kind: 'section', text: 'Calls' },
    { kind: 'item', text: phoneKit.agencyName },
    ...lines.flatMap((line): Block[] =>
      line ? [{ kind: 'fact', label: line.label, value: line.number }] : [],
    ),
    { kind: 'group', text: 'Have this ready' },
    ...phoneKit.summaryLines.map(
      ({ label, value }): Block => ({ kind: 'fact', label, value: typedByPerson(value) }),
    ),
    { kind: 'group', text: 'What to say' },
    bullets(phoneKit.scriptPoints),
    { kind: 'group', text: 'Ask before you hang up' },
    numbered(phoneKit.questionsToAsk),
    { kind: 'callLog', text: phoneKit.recordKeepReminder },
  ]
}

/** Everything in the plan, in the order it's read. Leaves out only what someone can't use on paper. */
export function buildPlanDocument(copy: PlanCopy): Block[] {
  const { plan, completedActionIds, checkedDocumentIds } = copy
  const terms = getPlanTerms(plan)
  return [
    ...openingBlocks(copy, new Date(plan.generatedAt)),

    { kind: 'section', text: 'Steps' },
    text(`Stuck on a step? See “${TROUBLE_TITLE}” near the end.`),
    ...STEP_GROUPS.flatMap(({ title, priorities }): Block[] => {
      const steps = plan.actions.filter((a) => priorities.includes(a.priority))
      if (steps.length === 0) return []
      return [
        { kind: 'group', text: title },
        ...steps.flatMap((step) => stepBlocks(step, completedActionIds.includes(step.id))),
      ]
    }),

    { kind: 'section', text: 'Heads-up' },
    ...groupFlags(plan).flatMap(({ title, flags }): Block[] => {
      if (flags.length === 0) return []
      return [
        { kind: 'group', text: title },
        ...flags.flatMap((flag): Block[] => [
          { kind: 'item', text: flag.title },
          text(flag.detail),
          text(`Tip: ${flag.tip}`),
          ...source(flag.source),
        ]),
      ]
    }),

    ...dateBlocks(copy),

    { kind: 'section', text: 'Documents' },
    ...DOCUMENT_GROUPS.flatMap(({ title, requirement }): Block[] => {
      const docs = plan.documents.filter((d) => d.requirement === requirement)
      if (docs.length === 0) return []
      return [
        { kind: 'group', text: title },
        ...docs.flatMap((doc): Block[] => [
          { kind: 'check', text: doc.label, isDone: checkedDocumentIds.includes(doc.id) },
          text(doc.whyNeeded),
          { kind: 'small', text: `Where to find it: ${doc.whereToFind}` },
        ]),
      ]
    }),

    ...callBlocks(plan),

    ...troubleBlocks(plan),

    ...(terms.length > 0 ? [{ kind: 'section', text: 'What these words mean' } as const] : []),
    ...terms.map(({ term, meaning }): Block => ({ kind: 'fact', label: term, value: meaning })),
  ]
}
