import { useEffect, useId, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Circle,
  ExternalLink,
  Info,
  Pencil,
  PhoneCall,
  Printer,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import { findDateProblems, type DateField } from '../rules/dateChecks'
import { formatCompactDate } from '../rules/dateUtils'
import { findTerms, getGlossary } from '../rules/glossary'
import { describeDue, getUpcomingSteps, isPressing } from '../rules/nextSteps'
import {
  DOCUMENT_GROUPS,
  FLAG_GROUPS,
  getPlanTerms,
  groupFlags,
  STEP_GROUPS,
} from '../rules/planGroups'
import { STATE_OPTIONS } from '../rules/states/registry'
import type {
  ActionPlan,
  GlossaryTerm,
  ResolvedAction,
  ResolvedDocument,
  ResolvedFlag,
  SourceCitation,
  Trouble,
} from '../rules/schema'
import {
  getSkippedQuestions,
  type ClaimIntake,
  type StateCode,
} from '../types/claim'
import { splitPhoneNumbers } from '../utils/phone'
import { isPhoneApp } from '../utils/platform'
import type { IntakeTarget } from '../utils/screens'
import { OutOfDateNotice } from './OutOfDateNotice'
import { PhoneText } from './PhoneText'
import { PlanPdfButtons } from './PlanPdfButtons'
import { ServiceAlertNotice } from './ServiceAlertNotice'

interface ActionPlanViewProps {
  plan: ActionPlan
  today: Date
  intake: ClaimIntake
  completedActionIds: string[]
  checkedDocumentIds: string[]
  onToggleAction: (id: string) => void
  onToggleDocument: (id: string) => void
  onOverrideFilingState: (state: StateCode | null) => void
  onEditIntake: (target?: IntakeTarget) => void
  onResetAll?: () => void
  remindersPanel?: ReactNode
}

type PlanTab = 'steps' | 'headsUp' | 'dates' | 'documents' | 'calls'

const FLAG_ICONS: Record<
  ResolvedFlag['severity'],
  { icon: typeof Info; label: string; className: string }
> = {
  blocker: { icon: XCircle, label: 'Important limit', className: 'text-rose-700' },
  caution: { icon: AlertTriangle, label: 'Be careful', className: 'text-amber-700' },
  positive: { icon: CheckCircle2, label: 'Good sign', className: 'text-teal-700' },
  info: { icon: Info, label: 'Good to know', className: 'text-navy-600' },
}

const QUIET_BUTTON =
  'inline-flex min-h-11 items-center gap-2 text-base font-semibold text-navy-700 underline-offset-4 hover:underline'

/** The one thing to do first, then the next few dates after it. */
function NextStepPanel({
  plan,
  completedActionIds,
  onAddNoticeDate,
  onShowStep,
}: {
  plan: ActionPlan
  completedActionIds: string[]
  onAddNoticeDate: () => void
  onShowStep: (id: string) => void
}) {
  const upcoming = getUpcomingSteps(plan.actions, completedActionIds)
  const next = upcoming[0] ?? plan.actions.find((a) => !completedActionIds.includes(a.id))
  const later = upcoming.slice(1, 4)

  if (!next) {
    return (
      <div className="print-break-avoid mt-6 rounded-2xl border border-teal-600 bg-white p-5">
        <h2 className="text-xl font-bold text-teal-800">You’ve checked off every step</h2>
        <p className="mt-1 text-base leading-relaxed text-slate-700">
          Keep certifying on schedule, and open any letters right away.
        </p>
      </div>
    )
  }

  const askForNoticeDate = next.deadlineOnNotice && Boolean(plan.statePack.appealDays)

  return (
    <div className="print-break-avoid print-shadow-none mt-6 rounded-2xl border border-navy-300 bg-white p-5 shadow-elevated sm:p-6">
      <h2
        className={`text-xl font-bold leading-snug ${isPressing(next) ? 'text-rose-700' : 'text-navy-900'}`}
      >
        {describeDue(next)}
      </h2>
      <p className="mt-1 text-base font-semibold leading-snug text-navy-900">{next.title}</p>

      <div className="no-print mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        {askForNoticeDate && (
          <button
            type="button"
            onClick={onAddNoticeDate}
            className="inline-flex min-h-11 items-center rounded-xl bg-navy-700 px-4 py-2.5 text-left text-base font-semibold text-white transition hover:bg-navy-800"
          >
            Add the date on my notice
          </button>
        )}
        {next.officialLink && (
          <a
            href={next.officialLink.url}
            target="_blank"
            rel="noreferrer"
            className={
              askForNoticeDate
                ? QUIET_BUTTON
                : 'inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 py-2.5 text-base font-semibold text-white transition hover:bg-navy-800'
            }
          >
            <span>{next.officialLink.label}</span>
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
        )}
        <button type="button" onClick={() => onShowStep(next.id)} className={QUIET_BUTTON}>
          How to do this
        </button>
      </div>

      {later.length > 0 && (
        <ul
          aria-label="Coming up after that"
          className="mt-4 divide-y divide-slate-200 border-t border-slate-200 text-base"
        >
          {later.map((step) => (
            <li
              key={step.id}
              className="flex flex-col gap-x-4 py-3 last:pb-0 sm:flex-row sm:justify-between"
            >
              <span className="text-navy-900">{step.dueName ?? step.title}</span>
              <span
                className={`tabular-nums ${isPressing(step) ? 'font-semibold text-rose-700' : 'text-slate-600'}`}
              >
                {describeDue(step)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Something missing that would make the plan more accurate, with a way to add it. */
function PlanGap({
  children,
  buttonLabel,
  onFix,
}: {
  children: ReactNode
  buttonLabel: string
  onFix: () => void
}) {
  return (
    <div className="flex flex-col items-start gap-x-6 gap-y-2 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p>{children}</p>
      <button
        type="button"
        onClick={onFix}
        className="no-print min-h-11 shrink-0 rounded-xl border border-amber-700 bg-white px-4 py-2 text-base font-semibold text-amber-950 transition hover:bg-amber-100"
      >
        {buttonLabel}
      </button>
    </div>
  )
}

/** One tab of the plan. Every tab is printed, whichever one is open on screen. */
function PlanSection({
  title,
  isOpen,
  children,
}: {
  title: string
  isOpen: boolean
  children: ReactNode
}) {
  return (
    <section className={`mt-6 ${isOpen ? 'block' : 'hidden print:block'}`}>
      <h2 className="sr-only print:not-sr-only print:mb-3 print:text-xl print:font-bold">{title}</h2>
      <div className="space-y-7">{children}</div>
    </section>
  )
}

/** A heading over one white box of rows. */
function RowGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-xl font-bold text-navy-900">{title}</h3>
      <div className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        {children}
      </div>
    </div>
  )
}

/** What the official words nearby mean. On paper, they are listed once at the end instead. */
function WordMeanings({ terms }: { terms: GlossaryTerm[] }) {
  return terms.map(({ term, meaning }) => (
    <p key={term} className="print:hidden">
      <strong className="font-semibold text-navy-900">What “{term.toLowerCase()}” means:</strong>{' '}
      {meaning}
    </p>
  ))
}

function OfficialSource({ source }: { source: SourceCitation }) {
  return (
    <p className="text-sm text-slate-600">
      Official source:{' '}
      <a
        href={source.url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 font-semibold text-navy-700 underline underline-offset-4 hover:text-navy-900"
      >
        <span>{source.label}</span>
        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </a>
    </p>
  )
}

/** One problem, folded so the list is quick to look through. The fix is always printed. */
function TroubleRow({ trouble, terms }: { trouble: Trouble; terms: GlossaryTerm[] }) {
  const [isOpen, setIsOpen] = useState(false)
  const fixId = useId()
  return (
    <li>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-controls={fixId}
        className="group flex min-h-12 w-full items-center justify-between gap-3 py-2.5 text-left font-medium leading-snug text-navy-900"
      >
        <span className="group-hover:underline group-hover:underline-offset-4">{trouble.problem}</span>
        <ChevronDown
          aria-hidden="true"
          className={`no-print h-5 w-5 shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      <div id={fixId} className={`space-y-2 pb-4 ${isOpen ? 'block' : 'hidden print:block'}`}>
        <p>
          <PhoneText>{trouble.fix}</PhoneText>
        </p>
        <WordMeanings terms={terms} />
        {trouble.source && (
          <div className="print:hidden">
            <OfficialSource source={trouble.source} />
          </div>
        )}
      </div>
    </li>
  )
}

function StepRow({
  action,
  glossary,
  done,
  expanded,
  onToggleDone,
  onToggleExpanded,
}: {
  action: ResolvedAction
  glossary: GlossaryTerm[]
  done: boolean
  expanded: boolean
  onToggleDone: () => void
  onToggleExpanded: () => void
}) {
  const terms = findTerms(
    [
      action.title,
      action.summary,
      action.whyItMatters,
      ...(action.substeps ?? []),
      ...(action.phoneScript ?? []),
    ],
    glossary,
  )
  return (
    <article className="print-break-avoid flex items-start gap-1 px-2 sm:px-4">
      <button
        type="button"
        onClick={onToggleDone}
        aria-label={`${done ? 'Mark incomplete' : 'Mark complete'}: ${action.title}`}
        className="mt-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:text-teal-700"
      >
        {done ? <CheckCircle2 className="h-6 w-6 text-teal-700" aria-hidden="true" /> : <Circle className="h-6 w-6" aria-hidden="true" />}
      </button>

      <div className="min-w-0 flex-1">
        <h4>
          <button
            type="button"
            id={`step-${action.id}`}
            onClick={onToggleExpanded}
            aria-expanded={expanded}
            aria-controls={`step-${action.id}-details`}
            className="group flex w-full items-start justify-between gap-3 rounded-lg py-4 pr-2 text-left"
          >
            <span>
              <span
                className={`block text-base font-semibold leading-snug group-hover:underline group-hover:underline-offset-4 ${
                  done ? 'text-slate-500 line-through' : 'text-navy-900'
                }`}
              >
                {action.title}
              </span>
              {(!done || action.recurs) && (
                <span
                  className={`mt-1 block text-sm ${
                    isPressing(action) ? 'font-semibold text-rose-700' : 'text-slate-600'
                  }`}
                >
                  {describeDue(action)}
                </span>
              )}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={`no-print mt-0.5 h-5 w-5 shrink-0 text-slate-500 transition-transform ${expanded ? 'rotate-180' : ''}`}
            />
          </button>
        </h4>

        {/* Always printed, so the paper copy is complete. */}
        <div
          id={`step-${action.id}-details`}
          className={`max-w-[60ch] space-y-4 pb-6 pr-2 text-base leading-relaxed text-slate-700 ${
            expanded ? 'block' : 'hidden print:block'
          }`}
        >
          <p>
            <PhoneText>{action.summary}</PhoneText>
          </p>

          {action.officialLink && (
            <a
              href={action.officialLink.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-navy-300 px-4 py-2 font-semibold leading-snug text-navy-800 transition hover:bg-navy-50"
            >
              <span>{action.officialLink.label}</span>
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>
          )}

          {action.phoneInfo && (
            <p>
              {action.phoneInfo.label}:{' '}
              <PhoneText>{action.phoneInfo.number}</PhoneText>
              {action.phoneInfo.hours && (
                <span className="block text-sm text-slate-600">
                  <PhoneText>{action.phoneInfo.hours}</PhoneText>
                </span>
              )}
            </p>
          )}

          {action.substeps && action.substeps.length > 0 && (
            <div>
              <h5 className="font-semibold text-navy-900">How to do it</h5>
              <ol className="mt-1 list-decimal space-y-1.5 pl-6">
                {action.substeps.map((sub) => (
                  <li key={sub}>
                    <PhoneText>{sub}</PhoneText>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {action.phoneScript && action.phoneScript.length > 0 && (
            <div>
              <h5 className="font-semibold text-navy-900">What to say</h5>
              <ul className="mt-1 list-disc space-y-1.5 pl-6">
                {action.phoneScript.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          )}

          <p>
            <strong className="font-semibold text-navy-900">Why it matters:</strong>{' '}
            {action.whyItMatters}
          </p>
          {action.formCode && (
            <p>
              <strong className="font-semibold text-navy-900">Form:</strong> {action.formCode}
            </p>
          )}
          {action.source && <OfficialSource source={action.source} />}
          <WordMeanings terms={terms} />

          <div className="pt-2">
            <h5 className="font-semibold text-navy-900">If something goes wrong</h5>
            <ul className="mt-1 divide-y divide-slate-200 border-y border-slate-200">
              {action.troubles.map((trouble) => (
                <TroubleRow
                  key={trouble.problem}
                  trouble={trouble}
                  terms={findTerms([trouble.problem, trouble.fix], glossary).filter(
                    (term) => !terms.includes(term),
                  )}
                />
              ))}
            </ul>
          </div>
        </div>
      </div>
    </article>
  )
}

function DocumentRow({
  doc,
  checked,
  onToggle,
}: {
  doc: ResolvedDocument
  checked: boolean
  onToggle: () => void
}) {
  return (
    <label className="print-break-avoid flex cursor-pointer items-start gap-4 p-4 sm:px-5">
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-400 accent-teal-700"
      />
      <span className="min-w-0 max-w-[60ch]">
        <span
          className={`block text-base font-semibold leading-snug ${
            checked ? 'text-slate-500 line-through' : 'text-navy-900'
          }`}
        >
          {doc.label}
        </span>
        <span className={`mt-1 text-base text-slate-700 ${checked ? 'hidden print:block' : 'block'}`}>
          {doc.whyNeeded}
        </span>
        <span className={`mt-1 text-sm text-slate-600 ${checked ? 'hidden print:block' : 'block'}`}>
          Where to find it: {doc.whereToFind}
        </span>
      </span>
    </label>
  )
}

export function ActionPlanView({
  plan,
  today,
  intake,
  completedActionIds,
  checkedDocumentIds,
  onToggleAction,
  onToggleDocument,
  onOverrideFilingState,
  onEditIntake,
  onResetAll,
  remindersPanel,
}: ActionPlanViewProps) {
  const [activeTab, setActiveTab] = useState<PlanTab>('steps')
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [showStateHelp, setShowStateHelp] = useState(false)
  const [stepToShow, setStepToShow] = useState<{ id: string } | null>(null)

  useEffect(() => {
    if (!stepToShow) return
    const step = document.getElementById(`step-${stepToShow.id}`)
    step?.scrollIntoView({ block: 'start' })
    step?.focus({ preventScroll: true })
  }, [stepToShow])

  const { statePack, routing, filing, baseYear, phoneKit } = plan
  const isUnlisted = statePack.code === 'OTHER'
  const filingStateOptions = STATE_OPTIONS.filter((s) => routing.filingStateOptions.includes(s.code))
  const filingDateNeeded = filing.status === 'date_needed'
  const mainTel = splitPhoneNumbers(phoneKit.primaryNumber).find((part) => part.tel)?.tel
  const skippedQuestions = getSkippedQuestions(intake)
  const dateProblemEntries = Object.entries(findDateProblems(intake, today)) as Array<
    [DateField, string]
  >

  const completedSet = new Set(completedActionIds)
  const checkedDocSet = new Set(checkedDocumentIds)
  const doneSteps = plan.actions.filter((a) => completedSet.has(a.id)).length
  const doneDocs = plan.documents.filter((d) => checkedDocSet.has(d.id)).length
  const glossary = getGlossary(statePack)
  const flagGroups = groupFlags(plan)
  // Every heads-up is open at once, so each word is only explained the first time it comes up.
  const flagTerms = new Map<string, GlossaryTerm[]>()
  const explained = new Set<GlossaryTerm>()
  for (const flag of flagGroups.flatMap((group) => group.flags)) {
    const newTerms = findTerms([flag.title, flag.detail, flag.tip], glossary).filter(
      (term) => !explained.has(term),
    )
    newTerms.forEach((term) => explained.add(term))
    flagTerms.set(flag.id, newTerms)
  }
  const planTerms = getPlanTerms(plan)

  const warningCount = plan.eligibilityFlags.filter((f) =>
    FLAG_GROUPS[0].severities.includes(f.severity),
  ).length

  // The first two notes can change where someone files, so they are never tucked away.
  const mainNotes = plan.intro.notes.slice(0, 2)
  const moreNotes = [...plan.intro.notes.slice(2), routing.liableVsAgentNote].filter(Boolean)
  const hasStateHelp = moreNotes.length > 0 || filingStateOptions.length > 1

  const tabs: Array<{ id: PlanTab; label: string }> = [
    { id: 'steps', label: 'Steps' },
    { id: 'headsUp', label: warningCount > 0 ? `Heads-up (${warningCount})` : 'Heads-up' },
    { id: 'dates', label: 'Dates' },
    { id: 'documents', label: 'Documents' },
    { id: 'calls', label: 'Calls' },
  ]

  const toggleStepDone = (id: string) => {
    if (!completedSet.has(id)) setExpandedIds((prev) => ({ ...prev, [id]: false }))
    onToggleAction(id)
  }

  const showStep = (id: string) => {
    setActiveTab('steps')
    setExpandedIds((prev) => ({ ...prev, [id]: true }))
    setStepToShow({ id })
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Print-only title header */}
      <div className="print-only mb-5 hidden border-b-2 border-navy-800 pb-3">
        <p className="text-xl font-bold text-navy-900">
          ClaimPath Unemployment Action Packet
          {intake.firstName ? ` — ${intake.firstName}` : ''}
        </p>
        <p className="text-sm text-slate-600">
          Filing State: {statePack.name} ({statePack.code}) • Base Year:{' '}
          {filingDateNeeded ? 'add your filing date' : baseYear.quarterLabel} • Generated{' '}
          {new Date(plan.generatedAt).toLocaleDateString()} • Independent Guide
        </p>
      </div>

      <h1
        tabIndex={-1}
        className="text-[28px] font-extrabold leading-tight tracking-tight text-navy-900 [text-wrap:balance] focus:outline-none sm:text-[32px]"
      >
        {plan.intro.headline}
      </h1>
      <p className="mt-3 max-w-[65ch] text-base leading-relaxed text-slate-700">
        {plan.intro.explanation}
      </p>
      {!routing.hasFullRulesForRecommended && (
        <p className="mt-2 max-w-[65ch] text-base font-semibold leading-relaxed text-amber-900">
          We only cover the basics for {isUnlisted ? 'your state' : statePack.name}. Check the
          details on the official site.
        </p>
      )}

      <ServiceAlertNotice alert={statePack.serviceAlert} />
      <OutOfDateNotice statePack={statePack} today={today} />

      <NextStepPanel
        plan={plan}
        completedActionIds={completedActionIds}
        onAddNoticeDate={() => onEditIntake('determinationDate')}
        onShowStep={showStep}
      />
      {remindersPanel}

      {(dateProblemEntries.length > 0 || filingDateNeeded || skippedQuestions.length > 0) && (
        <div className="mt-4 divide-y divide-amber-300 rounded-2xl border border-amber-300 bg-amber-50 px-5 text-base leading-relaxed text-amber-950">
          {dateProblemEntries.length > 0 && (
            <PlanGap
              buttonLabel="Fix date"
              onFix={() => onEditIntake(dateProblemEntries[0][0])}
            >
              <strong>One of your dates couldn’t be used.</strong> {dateProblemEntries[0][1]}
            </PlanGap>
          )}
          {filingDateNeeded && (
            <PlanGap buttonLabel="Add filing date" onFix={() => onEditIntake('claimFiledDate')}>
              <strong>When did you file your claim?</strong> We need that date to work out some of
              your deadlines.
            </PlanGap>
          )}
          {skippedQuestions.length > 0 && (
            <PlanGap
              buttonLabel={skippedQuestions.length === 1 ? 'Answer it' : 'Answer them'}
              onFix={() => onEditIntake(skippedQuestions[0])}
            >
              <strong>
                You skipped {skippedQuestions.length}{' '}
                {skippedQuestions.length === 1 ? 'question' : 'questions'}.
              </strong>{' '}
              We treated {skippedQuestions.length === 1 ? 'it' : 'them'} as “not sure”, so some steps
              may not fit you.
            </PlanGap>
          )}
        </div>
      )}

      {(mainNotes.length > 0 || hasStateHelp) && (
        <div className="mt-8 max-w-[65ch] space-y-2 text-base leading-relaxed text-slate-700">
          <h2 className="text-xl font-bold text-navy-900">Is this the right state?</h2>
          {mainNotes.map((note) => (
            <p key={note}>{note}</p>
          ))}
          {hasStateHelp && (
            <>
              <button
                type="button"
                onClick={() => setShowStateHelp(!showStateHelp)}
                aria-expanded={showStateHelp}
                aria-controls="state-help"
                className={`no-print ${QUIET_BUTTON}`}
              >
                <span>More about which state to use</span>
                <ChevronDown
                  aria-hidden="true"
                  className={`h-5 w-5 shrink-0 transition-transform ${showStateHelp ? 'rotate-180' : ''}`}
                />
              </button>
              <div
                id="state-help"
                className={`space-y-2 ${showStateHelp ? 'block' : 'hidden print:block'}`}
              >
                {moreNotes.map((note) => (
                  <p key={note}>{note}</p>
                ))}
                {filingStateOptions.length > 1 && (
                  <div className="no-print pt-2">
                    <label htmlFor="filing-state-override" className="font-semibold text-navy-900">
                      Filing in a different state?
                    </label>
                    <select
                      id="filing-state-override"
                      value={routing.recommendedState}
                      onChange={(e) => {
                        const val = e.target.value as StateCode
                        onOverrideFilingState(val === routing.defaultState ? null : val)
                      }}
                      className="mt-1 block min-h-11 w-full rounded-xl border border-slate-400 bg-white px-3 py-2 text-base text-navy-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200 sm:max-w-sm"
                    >
                      {filingStateOptions.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.name} ({s.fullRules ? 'full guide' : 'basics only'})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      <div className="no-print mt-4 flex flex-wrap items-center gap-x-6">
        <button type="button" onClick={() => onEditIntake()} className={QUIET_BUTTON}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Edit my answers
        </button>
        {isPhoneApp ? (
          <PlanPdfButtons
            plan={plan}
            intake={intake}
            completedActionIds={completedActionIds}
            checkedDocumentIds={checkedDocumentIds}
            className={QUIET_BUTTON}
          />
        ) : (
          <button type="button" onClick={() => window.print()} className={QUIET_BUTTON}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print or save
          </button>
        )}
        <a
          href={statePack.officialPortalUrl}
          target="_blank"
          rel="noreferrer"
          className={QUIET_BUTTON}
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          {isUnlisted ? 'Find my state’s site' : `${statePack.agencyShortName} website`}
        </a>
        {onResetAll && (
          <button
            type="button"
            onClick={onResetAll}
            className={`${QUIET_BUTTON} sm:hidden`}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset
          </button>
        )}
      </div>

      <nav
        aria-label="Plan sections"
        className="no-print mt-6 flex justify-between overflow-x-auto border-b border-slate-300 sm:justify-start sm:gap-x-6"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={active ? 'true' : undefined}
              className={`min-h-12 min-w-11 shrink-0 whitespace-nowrap border-b-[3px] px-1 text-sm font-semibold transition-colors focus-visible:-outline-offset-2 sm:text-base ${
                active
                  ? 'border-navy-700 text-navy-900'
                  : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-navy-900'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </nav>

      <PlanSection title="Steps" isOpen={activeTab === 'steps'}>
        <div className="no-print flex items-center gap-4">
          <p className="shrink-0 text-base text-slate-700 tabular-nums">
            {doneSteps} of {plan.actions.length} done
          </p>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
            <div
              className="h-full rounded-full bg-teal-600 transition-[width] duration-300"
              style={{ width: `${(doneSteps / Math.max(plan.actions.length, 1)) * 100}%` }}
            />
          </div>
        </div>
        <p className="no-print max-w-[65ch] text-base leading-relaxed text-slate-700">
          Open a step to see how to do it, and how to get back on track if something goes wrong.
        </p>

        {STEP_GROUPS.map((group) => {
          const steps = plan.actions.filter((a) => group.priorities.includes(a.priority))
          if (steps.length === 0) return null
          return (
            <RowGroup key={group.title} title={group.title}>
              {steps.map((action) => (
                <StepRow
                  key={action.id}
                  action={action}
                  glossary={glossary}
                  done={completedSet.has(action.id)}
                  expanded={Boolean(expandedIds[action.id])}
                  onToggleDone={() => toggleStepDone(action.id)}
                  onToggleExpanded={() =>
                    setExpandedIds((prev) => ({ ...prev, [action.id]: !prev[action.id] }))
                  }
                />
              ))}
            </RowGroup>
          )
        })}
      </PlanSection>

      <PlanSection title="Heads-up" isOpen={activeTab === 'headsUp'}>
        {flagGroups.map(({ title, flags }) => {
          if (flags.length === 0) return null
          return (
            <RowGroup key={title} title={title}>
              {flags.map((flag) => {
                const { icon: Icon, label, className } = FLAG_ICONS[flag.severity]
                return (
                  <article key={flag.id} className="print-break-avoid flex items-start gap-4 p-4 sm:p-5">
                    <Icon
                      role="img"
                      aria-label={label}
                      className={`mt-0.5 h-5 w-5 shrink-0 ${className}`}
                    />
                    <div className="max-w-[60ch] space-y-2 text-base leading-relaxed text-slate-700">
                      <h4 className="font-semibold leading-snug text-navy-900">{flag.title}</h4>
                      <p>
                        <PhoneText>{flag.detail}</PhoneText>
                      </p>
                      <p>
                        <strong className="font-semibold text-navy-900">Tip:</strong>{' '}
                        <PhoneText>{flag.tip}</PhoneText>
                      </p>
                      {flag.source && <OfficialSource source={flag.source} />}
                      <WordMeanings terms={flagTerms.get(flag.id) ?? []} />
                    </div>
                  </article>
                )
              })}
            </RowGroup>
          )
        })}

        <p className="max-w-[65ch] text-sm leading-relaxed text-slate-600">
          {isUnlisted ? 'Your state’s unemployment agency' : statePack.agencyName} makes the final
          decision about whether you qualify, based on wage records from your employer and what each
          of you says about how the job ended. Always check current limits and deadlines on the
          official site.
        </p>
      </PlanSection>

      <PlanSection title="Dates" isOpen={activeTab === 'dates'}>
        <p className="max-w-[65ch] text-base leading-relaxed text-slate-700">
          {filing.status === 'not_filed'
            ? `You haven’t filed yet, so these dates assume you file on ${formatCompactDate(filing.date ?? today)}. They will move if you file later.`
            : filing.date
              ? `Counted from the date you filed (${formatCompactDate(filing.date)}).`
              : 'Add the date you filed to calculate your deadlines.'}{' '}
          If a date on an official notice is different, follow the notice.
        </p>

        <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {plan.timeline.map((ms) => {
            const isDone = Boolean(ms.actionId && completedSet.has(ms.actionId))
            const action = plan.actions.find((a) => a.id === ms.actionId)
            const urgent =
              !isDone && (ms.status === 'overdue' || Boolean(action && isPressing(action)))
            return (
              <li
                key={ms.id}
                className="print-break-avoid gap-x-6 p-4 sm:grid sm:grid-cols-[10rem_1fr] sm:p-5"
              >
                <div className="mb-2 sm:mb-0">
                  <p className="text-base font-semibold tabular-nums text-navy-900">{ms.dateLabel}</p>
                  <p
                    className={`text-sm ${urgent ? 'font-semibold text-rose-700' : 'text-slate-600'}`}
                  >
                    {isDone ? 'Done' : ms.relativeLabel}
                  </p>
                </div>
                <div className="text-base">
                  <h3 className="font-semibold leading-snug text-navy-900">{ms.title}</h3>
                  <p className="mt-1 leading-relaxed text-slate-700">
                    <PhoneText>{ms.detail}</PhoneText>
                  </p>
                </div>
              </li>
            )
          })}
        </ul>

        <div className="print-break-avoid max-w-[65ch] text-base leading-relaxed text-slate-700">
          <h3 className="text-xl font-bold text-navy-900">Your estimated base year</h3>
          <p className="mt-2">
            {filingDateNeeded ? (
              'Add the date you filed to see this. It depends on when your claim started.'
            ) : (
              <>
                <strong className="font-semibold text-navy-900">
                  {baseYear.startDateLabel} – {baseYear.endDateLabel}
                </strong>{' '}
                ({baseYear.quarterLabel}){filing.status === 'not_filed' &&
                  `, if you file on ${formatCompactDate(filing.date ?? today)}`}
                .
                This is usually the period of wages your claim is based on. It skips the most recent
                completed quarter ({baseYear.excludedQuarterLabel.split(' ').slice(0, 2).join(' ')}).
              </>
            )}
          </p>
        </div>
      </PlanSection>

      <PlanSection title="Documents" isOpen={activeTab === 'documents'}>
        <p className="no-print text-base text-slate-700 tabular-nums">
          {doneDocs} of {plan.documents.length} ready
        </p>
        {DOCUMENT_GROUPS.map((group) => {
          const docs = plan.documents.filter((d) => d.requirement === group.requirement)
          if (docs.length === 0) return null
          return (
            <RowGroup key={group.title} title={group.title}>
              {docs.map((doc) => (
                <DocumentRow
                  key={doc.id}
                  doc={doc}
                  checked={checkedDocSet.has(doc.id)}
                  onToggle={() => onToggleDocument(doc.id)}
                />
              ))}
            </RowGroup>
          )
        })}
      </PlanSection>

      <PlanSection title="Calls" isOpen={activeTab === 'calls'}>
        <div className="space-y-8 text-base leading-relaxed text-slate-700">
          <div className="print-break-avoid rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold leading-snug text-navy-900">{phoneKit.agencyName}</h3>
            {mainTel ? (
              <a
                href={`tel:${mainTel}`}
                className="my-3 flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-navy-700 px-5 py-2.5 text-xl font-bold tabular-nums text-white transition hover:bg-navy-800 print:my-0 print:block print:bg-white print:p-0 print:text-navy-900 sm:inline-flex"
              >
                <PhoneCall className="no-print h-5 w-5 shrink-0" aria-hidden="true" />
                Call {phoneKit.primaryNumber}
              </a>
            ) : (
              <p className="mt-1 text-xl font-bold text-navy-900">{phoneKit.primaryNumber}</p>
            )}
            <p>{phoneKit.hours}</p>
            {[
              phoneKit.automatedOption,
              phoneKit.spanishCertificationPhone && {
                label: 'Español (weekly certifications)',
                number: phoneKit.spanishCertificationPhone,
              },
              phoneKit.virtualAssistant && {
                label: 'Automated virtual assistant',
                number: phoneKit.virtualAssistant,
              },
            ].map(
              (line) =>
                line && (
                  <p key={line.label} className="mt-3">
                    {line.label}
                    <span className="flex min-h-11 flex-wrap items-center gap-x-1.5">
                      <PhoneText>{line.number}</PhoneText>
                    </span>
                  </p>
                ),
            )}
          </div>

          <div className="print-break-avoid">
            <h3 className="text-xl font-bold text-navy-900">Have this ready</h3>
            <dl className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
              {phoneKit.summaryLines.map((line) => (
                <div key={line.label} className="gap-x-6 py-2.5 sm:grid sm:grid-cols-[14rem_1fr]">
                  <dt className="text-slate-600">{line.label}</dt>
                  <dd className="font-semibold text-navy-900">{line.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="print-break-avoid max-w-[65ch]">
            <h3 className="text-xl font-bold text-navy-900">What to say</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-6">
              {phoneKit.scriptPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>

          <div className="print-break-avoid max-w-[65ch]">
            <h3 className="text-xl font-bold text-navy-900">Ask before you hang up</h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-6">
              {phoneKit.questionsToAsk.map((question) => (
                <li key={question}>{question}</li>
              ))}
            </ol>
          </div>

          <div className="print-break-avoid">
            <h3 className="text-xl font-bold text-navy-900">Keep a call log</h3>
            <p className="mt-2 max-w-[65ch]">
              {phoneKit.recordKeepReminder}{' '}
              <span className="no-print">
                Your {isPhoneApp ? 'PDF' : 'printed plan'} has a call log you can fill in.
              </span>
            </p>
            <div className="print-only mt-3 hidden">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr>
                    {['Date / time', 'Who you spoke to', 'Ticket number / what they said'].map((title) => (
                      <th key={title} className="w-1/3 border border-slate-400 px-2.5 py-2 font-semibold">
                        {title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4].map((row) => (
                    <tr key={row} className="h-14">
                      {[1, 2, 3].map((cell) => (
                        <td key={cell} className="border border-slate-400">
                          &nbsp;
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </PlanSection>

      {/* Only on paper. On screen, each word is explained where it comes up. */}
      <PlanSection title="What these words mean" isOpen={false}>
        <dl className="space-y-1.5 text-base text-slate-700">
          {planTerms.map(({ term, meaning }) => (
            <div key={term} className="print-break-avoid">
              <dt className="inline font-semibold text-navy-900">{term}:</dt>{' '}
              <dd className="inline">{meaning}</dd>
            </div>
          ))}
        </dl>
      </PlanSection>
    </div>
  )
}
