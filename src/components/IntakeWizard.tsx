import { useState, type ChangeEvent, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  FileWarning,
  Info,
  Plus,
  ShieldCheck,
  User,
} from 'lucide-react'
import { findDateProblems, type DateField } from '../rules/dateChecks'
import { getClaimWeekStart, parseLocalDate, toIsoDate } from '../rules/dateUtils'
import { getFirstFilingDay } from '../rules/filingDay'
import { getDefaultFilingState } from '../rules/engine'
import { getStatePack, STATE_OPTIONS } from '../rules/states/registry'
import {
  getSkippedQuestions,
  hasDecision,
  type ClaimIntake,
  type ClaimStage,
  type EmploymentType,
  type SeparationReason,
  type StateCode,
} from '../types/claim'
import { SAVED_PLACE } from '../utils/platform'
import { FIELD_STEP, type IntakeTarget } from '../utils/screens'

interface IntakeWizardProps {
  intake: ClaimIntake
  /** The step to show, counted from 0. */
  step: number
  onChange: (next: ClaimIntake) => void
  onGoToStep: (step: number) => void
  /** Opens the step a question is on and jumps to that question. */
  onGoToField: (field: IntakeTarget) => void
  onBack: () => void
  onComplete: () => void
}

const STEPS = [
  { id: 0, title: 'About you', short: 'About you', icon: User },
  { id: 1, title: 'Where you worked', short: 'Work states', icon: Briefcase },
  { id: 2, title: 'Your employer and job', short: 'Your job', icon: Building2 },
  { id: 3, title: 'Reason for Separation', short: 'Separation', icon: FileWarning },
]

type SeparationOption = {
  value: SeparationReason
  label: string
  hint: string
  tone: 'neutral' | 'good' | 'caution'
}

const SEPARATION_GROUPS: Array<{
  heading: string
  subtext: string
  options: SeparationOption[]
}> = [
  {
    heading: 'Layoff, Contract & Reduced Hours',
    subtext: 'Generally the most straightforward claims when employer work ends or slows.',
    options: [
      {
        value: 'layoff',
        label: 'Laid off / Lack of work',
        hint: 'Downsizing, position eliminated, plant/store closure',
        tone: 'good',
      },
      {
        value: 'contract_ended',
        label: 'Temp / seasonal / contract ended',
        hint: 'Assignment completed with no new placement yet',
        tone: 'good',
      },
      {
        value: 'reduced_hours',
        label: 'Hours significantly reduced',
        hint: 'Still employed part-time, earning much less',
        tone: 'good',
      },
    ],
  },
  {
    heading: 'Discharge / Fired',
    subtext: 'Pick the closest reason your employer gave — the unemployment office looks closely at each category.',
    options: [
      {
        value: 'fired_rule_violation',
        label: 'Rule Violation',
        hint: 'Alleged breach of company policy or workplace rule',
        tone: 'caution',
      },
      {
        value: 'fired_absenteeism',
        label: 'Absenteeism',
        hint: 'Absences, tardiness, or attendance points',
        tone: 'caution',
      },
      {
        value: 'fired_drug_test',
        label: 'Failure of Drug Test',
        hint: 'Failed or refused a workplace drug/alcohol screen',
        tone: 'caution',
      },
      {
        value: 'fired_unsatisfactory_performance',
        label: 'Unsatisfactory Work Performance',
        hint: 'Metrics, output, errors, or ability to meet standards',
        tone: 'caution',
      },
      {
        value: 'fired_negative_attitude',
        label: 'Negative Attitude',
        hint: 'Conduct, demeanor, or workplace morale cited',
        tone: 'caution',
      },
      {
        value: 'fired_equipment_damage',
        label: 'Damage to Equipment and Property',
        hint: 'Company vehicle, tools, or property damaged',
        tone: 'caution',
      },
      {
        value: 'fired_harassment',
        label: 'Harassment of Others',
        hint: 'Alleged harassment or hostile conduct toward coworkers/customers',
        tone: 'caution',
      },
      {
        value: 'fired_unknown_reason',
        label: 'Discharge — Unknown Reason',
        hint: 'Let go without being given a clear or specific reason',
        tone: 'neutral',
      },
      {
        value: 'fired_not_good_fit',
        label: 'Not a Good Fit',
        hint: 'Ended during probation or told role wasn’t the right match',
        tone: 'caution',
      },
    ],
  },
  {
    heading: 'Voluntary Quit & Other',
    subtext: 'If you resigned or aren’t sure how your separation is classified.',
    options: [
      {
        value: 'quit_work_conditions',
        label: 'Quit — work conditions or pay cut',
        hint: 'Safety, harassment, major schedule/pay change',
        tone: 'caution',
      },
      {
        value: 'quit_personal',
        label: 'Quit — personal / health / relocation',
        hint: 'Medical issue, caregiving, spouse relocation, etc.',
        tone: 'caution',
      },
      {
        value: 'quit_new_job',
        label: 'Quit — new job fell through',
        hint: 'Accepted another offer that was rescinded',
        tone: 'caution',
      },
      {
        value: 'unsure',
        label: 'Not sure / complicated',
        hint: 'Mixed signals or awaiting HR paperwork',
        tone: 'neutral',
      },
    ],
  },
]

const EMPLOYMENT_OPTIONS: Array<{ value: EmploymentType; label: string; hint: string }> = [
  { value: 'w2', label: 'Regular W-2 employee', hint: 'Standard payroll job (most common)' },
  { value: 'mixed', label: 'Mix of W-2 + 1099/gig', hint: 'Had both payroll and freelance income' },
  { value: 'federal', label: 'Federal civilian employee', hint: 'USPS, VA, federal agency, etc. (called a UCFE claim)' },
  { value: 'military', label: 'Military / Veteran', hint: 'Recently left active duty (called a UCX claim)' },
  { value: 'self_employed_1099', label: '1099 / Self-employed only', hint: 'Independent contractor or business owner' },
  { value: 'unsure', label: 'Not sure', hint: 'Not sure if I was W-2 or 1099' },
]

const STAGE_OPTIONS: Array<{ value: ClaimStage; label: string; hint: string }> = [
  { value: 'not_yet', label: 'Haven’t filed yet', hint: 'Starting from scratch' },
  {
    value: 'reopen_or_additional',
    label: 'Need to reopen a claim',
    hint: 'Already have a claim from the last 12 months',
  },
  { value: 'initial_submitted', label: 'Filed my claim', hint: 'Waiting for a decision or first payment' },
  { value: 'got_determination', label: 'Got a decision notice (determination)', hint: 'Says if you qualify or how much you’d get, such as Form UC-44F' },
  { value: 'appealing', label: 'Filing or awaiting an appeal', hint: 'Includes getting ready for a hearing' },
]

const PA_COUNTIES = [
  'Allegheny',
  'Berks',
  'Blair',
  'Bucks',
  'Butler',
  'Cambria',
  'Centre',
  'Chester',
  'Cumberland',
  'Dauphin',
  'Delaware',
  'Erie',
  'Fayette',
  'Franklin',
  'Lackawanna',
  'Lancaster',
  'Lebanon',
  'Lehigh',
  'Luzerne',
  'Lycoming',
  'Mercer',
  'Monroe',
  'Montgomery',
  'Northampton',
  'Philadelphia',
  'Schuylkill',
  'Washington',
  'Westmoreland',
  'York',
]

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

function FieldProblem({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p
      id={id}
      role="alert"
      className="mt-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800"
    >
      {children}
    </p>
  )
}

export function IntakeWizard({
  intake,
  step,
  onChange,
  onGoToStep,
  onGoToField,
  onBack,
  onComplete,
}: IntakeWizardProps) {
  const [showProblems, setShowProblems] = useState(false)
  const [openReasonGroups, setOpenReasonGroups] = useState<string[]>(() =>
    SEPARATION_GROUPS.filter((g) =>
      g.options.some((o) => o.value === intake.separationReason),
    ).map((g) => g.heading),
  )

  const today = new Date()
  const filedDate = intake.claimStage === 'not_yet' ? null : parseLocalDate(intake.claimFiledDate)
  const filingState = getStatePack(getDefaultFilingState(intake))
  const claimWeekStart = getClaimWeekStart(
    filedDate ?? getFirstFilingDay(intake, filingState, today),
  )
  const severance = filingState.getSeveranceThreshold?.(claimWeekStart)

  const update = <K extends keyof ClaimIntake>(field: K, value: ClaimIntake[K]) => {
    onChange({ ...intake, [field]: value })
  }

  const toggleOtherState = (code: StateCode) => {
    if (code === intake.primaryWorkState) return
    const exists = intake.otherWorkStates.includes(code)
    update(
      'otherWorkStates',
      exists ? intake.otherWorkStates.filter((s) => s !== code) : [...intake.otherWorkStates, code],
    )
  }

  const skipped = getSkippedQuestions(intake)
  const dateProblems = findDateProblems(intake, today)

  /** While someone is still typing the year, wait until they try to move on. */
  const problemWith = (field: DateField): string | undefined =>
    showProblems || parseLocalDate(intake[field]) ? dateProblems[field] : undefined

  const dateInputProps = (field: DateField, hintId?: string) => ({
    id: `field-${field}`,
    type: 'date' as const,
    value: intake[field],
    onChange: (e: ChangeEvent<HTMLInputElement>) => update(field, e.target.value),
    'aria-invalid': problemWith(field) ? true : undefined,
    'aria-describedby':
      [hintId, problemWith(field) && `field-${field}-problem`].filter(Boolean).join(' ') ||
      undefined,
  })

  const dateProblem = (field: DateField) => {
    const problem = problemWith(field)
    return problem ? <FieldProblem id={`field-${field}-problem`}>{problem}</FieldProblem> : null
  }

  const isMultiStatePreview =
    intake.residenceState !== intake.primaryWorkState || intake.otherWorkStates.length > 0

  const handleNext = () => {
    const isLastStep = step === STEPS.length - 1
    const needsFixing: IntakeTarget[] = [
      ...(intake.separationReason === '' ? (['separationReason'] as const) : []),
      ...(intake.claimStage === '' ? (['claimStage'] as const) : []),
      ...(Object.keys(dateProblems) as DateField[]),
    ]
    const first = needsFixing
      .filter((field) => isLastStep || FIELD_STEP[field] === step)
      .sort((a, b) => FIELD_STEP[a] - FIELD_STEP[b])[0]

    if (first) {
      setShowProblems(true)
      onGoToField(first)
      return
    }
    setShowProblems(false)
    if (isLastStep) {
      onComplete()
    } else {
      onGoToStep(step + 1)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Privacy note */}
      <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm text-teal-900">
        <ShieldCheck className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
        <span>
          <strong>Privacy-first:</strong> Everything saves locally {SAVED_PLACE}. Please do{' '}
          <strong>not</strong> enter your SSN, bank numbers, or passwords.
        </span>
      </div>

      {/* Stepper */}
      <div className="mb-6 grid grid-cols-4 gap-2">
        {STEPS.map((s) => {
          const Icon = s.icon
          const isCurrent = step === s.id
          const isPast = step > s.id
          const skippedHere = isPast ? skipped.filter((f) => FIELD_STEP[f] === s.id).length : 0
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onGoToStep(s.id)}
              aria-current={isCurrent ? 'step' : undefined}
              className={`flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 text-center transition sm:flex-row sm:justify-center sm:gap-2 sm:px-3 ${
                isCurrent
                  ? 'border-navy-600 bg-navy-700 text-white shadow-sm'
                  : skippedHere > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
                  : isPast
                    ? 'border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-100'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
              }`}
            >
              {isPast && skippedHere === 0 ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" aria-hidden="true" />
              ) : (
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span className="text-xs font-semibold min-[360px]:text-sm min-[360px]:leading-tight">
                {s.short}
                {skippedHere > 0 && <span className="block font-normal">{skippedHere} skipped</span>}
              </span>
            </button>
          )
        })}
      </div>

      {/* Form Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-8">
        <div className="flex items-baseline justify-between gap-4 border-b border-slate-100 pb-4">
          <h1
            tabIndex={-1}
            className="text-xl font-bold text-navy-900 focus:outline-none sm:text-2xl"
          >
            {STEPS[step].title}
          </h1>
          <p className="shrink-0 text-sm tabular-nums text-slate-600">
            Step {step + 1} of {STEPS.length}
          </p>
        </div>

        {/* STEP 1: Personal & Location */}
        {step === 0 && (
          <div className="mt-6 space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="field-firstName" className="block text-base font-semibold text-slate-800">
                  First name <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <p id="field-firstName-hint" className="mt-0.5 text-sm text-slate-600">Only used to label your printed plan.</p>
                <input
                  id="field-firstName"
                  aria-describedby="field-firstName-hint"
                  type="text"
                  value={intake.firstName}
                  onChange={(e) => update('firstName', e.target.value)}
                  placeholder="e.g. Jordan"
                  className="mt-2 w-full rounded-xl border border-slate-300 min-h-11 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
              </div>

              <div>
                <label htmlFor="field-residenceState" className="block text-base font-semibold text-slate-800">
                  State where you currently live
                </label>
                <p id="field-residenceState-hint" className="mt-0.5 text-sm text-slate-600">Helps work out where to file and where to register for job services.</p>
                <select
                  id="field-residenceState"
                  aria-describedby="field-residenceState-hint"
                  value={intake.residenceState}
                  onChange={(e) => update('residenceState', e.target.value as StateCode)}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  {STATE_OPTIONS.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {intake.residenceState === 'PA' && (
              <div>
                <label htmlFor="field-county" className="block text-base font-semibold text-slate-800">
                  PA County <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <p id="field-county-hint" className="mt-0.5 text-sm text-slate-600">
                  Goes in your call notes, for finding your nearest PA CareerLink® office.
                </p>
                <input
                  id="field-county"
                  aria-describedby="field-county-hint"
                  type="text"
                  list="pa-counties"
                  value={intake.county}
                  onChange={(e) => update('county', e.target.value)}
                  placeholder="e.g. Allegheny"
                  className="mt-2 w-full rounded-xl border border-slate-300 min-h-11 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
                <datalist id="pa-counties">
                  {PA_COUNTIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="field-hasValidId" className="block text-base font-semibold text-slate-800">
                  Do you have an unexpired photo ID?
                </label>
                <select
                  id="field-hasValidId"
                  value={intake.hasValidId}
                  onChange={(e) => update('hasValidId', e.target.value as ClaimIntake['hasValidId'])}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="">Choose an answer</option>
                  <option value="yes">Yes — valid driver’s license, state ID, or passport</option>
                  <option value="expired_or_missing">No / expired / misplaced</option>
                  <option value="unsure">Not sure</option>
                </select>
              </div>

              <div>
                <label htmlFor="field-prefersDirectDeposit" className="block text-base font-semibold text-slate-800">
                  How would you prefer to be paid?
                </label>
                <select
                  id="field-prefersDirectDeposit"
                  value={intake.prefersDirectDeposit}
                  onChange={(e) =>
                    update('prefersDirectDeposit', e.target.value as ClaimIntake['prefersDirectDeposit'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="">Choose an answer</option>
                  <option value="direct_deposit">Direct Deposit to bank account (fastest)</option>
                  <option value="debit_card">State-issued debit card</option>
                  <option value="unsure">Not sure yet</option>
                </select>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="field-workAuthorization" className="block text-base font-semibold text-slate-800">
                  Work authorization status
                </label>
                <select
                  id="field-workAuthorization"
                  value={intake.workAuthorization}
                  onChange={(e) =>
                    update('workAuthorization', e.target.value as ClaimIntake['workAuthorization'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="">Choose an answer</option>
                  <option value="citizen">U.S. citizen since birth</option>
                  <option value="work_authorized">Naturalized citizen, or authorized to work (EAD / Green Card / Visa)</option>
                  <option value="unsure">Prefer not to say / unsure</option>
                </select>
              </div>

              <div>
                <label htmlFor="field-preferredLanguage" className="block text-base font-semibold text-slate-800">
                  Preferred language
                </label>
                <select
                  id="field-preferredLanguage"
                  value={intake.preferredLanguage}
                  onChange={(e) =>
                    update('preferredLanguage', e.target.value as ClaimIntake['preferredLanguage'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="en">English</option>
                  <option value="es">Spanish (Español)</option>
                  <option value="other">Other language (request interpreter)</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Work History & States */}
        {step === 1 && (
          <div className="mt-6 space-y-6">
            <div>
              <label htmlFor="field-primaryWorkState" className="block text-base font-semibold text-slate-800">
                State where you physically worked most recently
              </label>
              <p id="field-primaryWorkState-hint" className="mt-0.5 text-sm text-slate-600">
                If you worked from home, that’s your home state, even if the company is somewhere else.
              </p>
              <select
                id="field-primaryWorkState"
                aria-describedby="field-primaryWorkState-hint"
                value={intake.primaryWorkState}
                onChange={(e) => {
                  const nextPrimary = e.target.value as StateCode
                  onChange({
                    ...intake,
                    primaryWorkState: nextPrimary,
                    otherWorkStates: intake.otherWorkStates.filter((s) => s !== nextPrimary),
                  })
                }}
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
              >
                {STATE_OPTIONS.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                    {s.fullRules ? '' : ' (basics only)'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p id="field-otherWorkStates-label" className="text-base font-semibold text-slate-800">
                Did you work in any OTHER states in the last 18 months?
              </p>
              <p id="field-otherWorkStates-hint" className="mt-0.5 text-sm text-slate-600">
                Select all that apply. Wages from each state may count toward one claim.
              </p>
              <div role="group" aria-labelledby="field-otherWorkStates-label" aria-describedby="field-otherWorkStates-hint" className="mt-3 flex flex-wrap gap-2">
                {STATE_OPTIONS.filter((s) => s.code !== intake.primaryWorkState).map((state) => {
                  const selected = intake.otherWorkStates.includes(state.code)
                  return (
                    <button
                      key={state.code}
                      type="button"
                      onClick={() => toggleOtherState(state.code)}
                      aria-pressed={selected}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 py-2 text-base font-semibold transition ${
                        selected
                          ? 'border-navy-600 bg-navy-700 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-navy-300 hover:bg-navy-50'
                      }`}
                    >
                      {selected ? (
                        <Check className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      )}
                      {state.code === 'OTHER' ? 'Another state' : `${state.name} (${state.code})`}
                    </button>
                  )
                })}
              </div>
              {isMultiStatePreview && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-navy-200 bg-navy-50 px-3.5 py-2.5 text-sm text-navy-800">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-navy-600" aria-hidden="true" />
                  <span>
                    <strong>More than one state is involved.</strong> Your plan will explain where to
                    file first, where to register for job services, and whether to ask about
                    combining your wages.
                  </span>
                </div>
              )}
            </div>

            <div>
              <p id="field-employmentType-label" tabIndex={-1} className="text-base font-semibold focus:outline-none text-slate-800">
                Type of employment (most recent / main job)
              </p>
              <div role="group" aria-labelledby="field-employmentType-label" className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                {EMPLOYMENT_OPTIONS.map((opt) => {
                  const active = intake.employmentType === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => update('employmentType', opt.value)}
                      aria-pressed={active}
                      className={`rounded-xl border p-3 text-left transition ${
                        active
                          ? 'border-navy-600 bg-navy-50 ring-1 ring-navy-600'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <p className="text-base font-semibold leading-snug text-navy-900">{opt.label}</p>
                      <p className="mt-0.5 text-sm text-slate-600">{opt.hint}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="field-weeksWorkedInBaseYear" className="block text-base font-semibold text-slate-800">
                  About how many weeks did you work in the past year or so?
                </label>
                <p id="field-weeksWorkedInBaseYear-hint" className="mt-0.5 text-sm text-slate-600">Pennsylvania usually requires at least 18 weeks with enough pay to count (“credit weeks”). It looks at 12 months that end 3 to 6 months before you apply.</p>
                <select
                  id="field-weeksWorkedInBaseYear"
                  aria-describedby="field-weeksWorkedInBaseYear-hint"
                  value={intake.weeksWorkedInBaseYear}
                  onChange={(e) =>
                    update('weeksWorkedInBaseYear', e.target.value as ClaimIntake['weeksWorkedInBaseYear'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="">Choose an answer</option>
                  <option value="18_plus">18 or more weeks</option>
                  <option value="under_18">Fewer than 18 weeks</option>
                  <option value="unsure">Not sure</option>
                </select>
              </div>

              <div>
                <label htmlFor="field-workArrangement" className="block text-base font-semibold text-slate-800">
                  Where did you do your work?
                </label>
                <p id="field-workArrangement-hint" className="mt-0.5 text-sm text-slate-600">
                  Decides which state your claim belongs to.
                </p>
                <select
                  id="field-workArrangement"
                  aria-describedby="field-workArrangement-hint"
                  value={intake.workArrangement}
                  onChange={(e) =>
                    update('workArrangement', e.target.value as ClaimIntake['workArrangement'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="">Choose an answer</option>
                  <option value="onsite">On-site at a workplace</option>
                  <option value="remote_same_state">Remote (company in same state)</option>
                  <option value="remote_different_state">Remote from home (company in another state)</option>
                  <option value="commuted_across_border">On-site, in a different state from where I live</option>
                </select>
              </div>
            </div>

            <fieldset>
              <legend className="pb-1 text-base font-semibold text-slate-800">
                Check any that also apply
              </legend>
              {[
                {
                  key: 'currentlyWorkingPartTime' as const,
                  label: 'I am still working part-time or picking up reduced hours',
                },
                {
                  key: 'expectingWrittenRecall' as const,
                  label: 'My employer gave me a written return-to-work / recall date',
                },
                {
                  key: 'unionMember' as const,
                  label: 'I am a union member / find jobs through a hiring hall',
                },
                {
                  key: 'workedForSchool' as const,
                  label: 'I worked for a school, university, or school contractor',
                },
              ].map((item) => (
                <label key={item.key} className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5 text-base leading-snug text-slate-700">
                  <input
                    type="checkbox"
                    checked={intake[item.key]}
                    onChange={(e) => update(item.key, e.target.checked)}
                    className="h-5 w-5 shrink-0 accent-navy-700"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </fieldset>
          </div>
        )}

        {/* STEP 3: Employer & Job Info */}
        {step === 2 && (
          <div className="mt-6 space-y-6">
            <p className="text-sm text-slate-600">
              These details are optional. Adding them puts what you’ll need for phone calls in one place on
              your plan.
            </p>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="field-companyName" className="block text-base font-semibold text-slate-800">
                  Most recent company name
                </label>
                <input
                  id="field-companyName"
                  type="text"
                  value={intake.companyName}
                  onChange={(e) => update('companyName', e.target.value)}
                  placeholder="e.g. Keystone Manufacturing LLC"
                  className="mt-2 w-full rounded-xl border border-slate-300 min-h-11 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
              </div>

              <div>
                <label htmlFor="field-companyLocation" className="block text-base font-semibold text-slate-800">
                  Company city &amp; state
                </label>
                <input
                  id="field-companyLocation"
                  type="text"
                  value={intake.companyLocation}
                  onChange={(e) => update('companyLocation', e.target.value)}
                  placeholder="e.g. Harrisburg, PA"
                  className="mt-2 w-full rounded-xl border border-slate-300 min-h-11 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label htmlFor="field-jobTitle" className="block text-base font-semibold text-slate-800">Job title</label>
                <input
                  id="field-jobTitle"
                  type="text"
                  value={intake.jobTitle}
                  onChange={(e) => update('jobTitle', e.target.value)}
                  placeholder="e.g. Shift Lead"
                  className="mt-2 w-full rounded-xl border border-slate-300 min-h-11 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
              </div>

              <div>
                <label htmlFor="field-startDate" className="block text-base font-semibold text-slate-800">Start date</label>
                <input
                  {...dateInputProps('startDate')}
                  max={toIsoDate(today)}
                  className="mt-2 w-full rounded-xl border border-slate-300 min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
                {dateProblem('startDate')}
              </div>

              <div>
                <label htmlFor="field-lastDayWorked" className="block text-base font-semibold text-slate-800">Last day worked</label>
                <input
                  {...dateInputProps('lastDayWorked')}
                  min={intake.startDate || undefined}
                  className="mt-2 w-full rounded-xl border border-slate-300 min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
                {dateProblem('lastDayWorked')}
              </div>
            </div>

            <div>
              <label htmlFor="field-feinStatus" className="block text-base font-semibold text-slate-800">
                {filingState.code === 'PA'
                  ? 'Do you have your employer’s tax ID number (FEIN) or PA UC account number?'
                  : 'Do you have your employer’s tax ID number (FEIN) or state UI account number?'}
              </label>
              <p id="field-feinStatus-hint" className="mt-0.5 text-sm text-slate-600">
                Found in Box b of your W-2. Do NOT enter the number here — just tell us if you have it handy.
              </p>
              <select
                id="field-feinStatus"
                aria-describedby="field-feinStatus-hint"
                value={intake.feinStatus}
                onChange={(e) => update('feinStatus', e.target.value as ClaimIntake['feinStatus'])}
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
              >
                <option value="">Choose an answer</option>
                <option value="yes">Yes — I have it written down</option>
                <option value="on_w2">I can grab it from my W-2 / pay stub</option>
                <option value="no_unsure">No — I don’t know where to find it</option>
              </select>
            </div>

            <fieldset>
              <legend className="pb-1 text-base font-semibold text-slate-800">
                Check any that apply
              </legend>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5 text-base leading-snug text-slate-700">
                <input
                  type="checkbox"
                  checked={intake.multipleEmployersLast18Months}
                  onChange={(e) => update('multipleEmployersLast18Months', e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-navy-700"
                />
                <span>I had more than one employer in the last 18 months</span>
              </label>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5 text-base leading-snug text-slate-700">
                <input
                  type="checkbox"
                  checked={intake.hasSeparationNotice}
                  onChange={(e) => update('hasSeparationNotice', e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-navy-700"
                />
                <span>I received a written termination/layoff notice or exit letter</span>
              </label>
            </fieldset>
          </div>
        )}

        {/* STEP 4: Reason for Separation & Status */}
        {step === 3 && (
          <div className="mt-6 space-y-6">
            <div>
              <p id="field-separationReason-label" tabIndex={-1} className="text-base font-semibold focus:outline-none text-slate-800">
                How did your job end (or change)?{' '}
                <span className="font-normal text-slate-500">(required)</span>
              </p>
              <p id="field-separationReason-hint" className="mt-0.5 text-sm text-slate-600">
                Open the group that fits, then pick the closest reason. This decides which steps,
                documents, and warnings go in your plan.
              </p>
              {showProblems && intake.separationReason === '' && (
                <FieldProblem>
                  Choose how your job ended. If it’s complicated, open “Voluntary Quit &amp; Other” and
                  pick “Not sure / complicated”.
                </FieldProblem>
              )}
              <div role="group" aria-labelledby="field-separationReason-label" aria-describedby="field-separationReason-hint" className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
                {SEPARATION_GROUPS.map((group, groupIndex) => {
                  const isOpen = openReasonGroups.includes(group.heading)
                  const chosen = group.options.find((o) => o.value === intake.separationReason)
                  return (
                    <div key={group.heading}>
                      <h2>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenReasonGroups((open) =>
                              isOpen
                                ? open.filter((h) => h !== group.heading)
                                : [...open, group.heading],
                            )
                          }
                          aria-expanded={isOpen}
                          aria-controls={`reason-group-${groupIndex}`}
                          className="flex w-full items-center justify-between gap-3 rounded-lg py-4 text-left"
                        >
                          <span>
                            <span className="block text-base font-bold text-navy-900">
                              {group.heading}
                            </span>
                            <span className="block text-sm text-slate-600">
                              {chosen && !isOpen ? `You chose: ${chosen.label}` : group.subtext}
                            </span>
                          </span>
                          <ChevronDown
                            aria-hidden="true"
                            className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                          />
                        </button>
                      </h2>
                      <div
                        id={`reason-group-${groupIndex}`}
                        className={isOpen ? 'grid gap-2.5 pb-5 sm:grid-cols-2' : 'hidden'}
                      >
                        {group.options.map((opt) => {
                          const active = intake.separationReason === opt.value
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => update('separationReason', opt.value)}
                              aria-pressed={active}
                              className={`rounded-xl border p-3 text-left transition ${
                                active
                                  ? opt.tone === 'caution'
                                    ? 'border-amber-500 bg-amber-50 ring-1 ring-amber-500'
                                    : opt.tone === 'good'
                                      ? 'border-teal-600 bg-teal-50 ring-1 ring-teal-600'
                                      : 'border-navy-600 bg-navy-50 ring-1 ring-navy-600'
                                  : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              <p className="text-base font-semibold leading-snug text-navy-900">
                                {opt.label}
                              </p>
                              <p className="mt-1 text-sm leading-snug text-slate-600">
                                {opt.hint}
                              </p>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="field-receivingSeverance" className="block text-base font-semibold text-slate-800">
                  Are you receiving severance pay?
                </label>
                <p id="field-receivingSeverance-hint" className="mt-0.5 text-sm text-slate-600">
                  {severance
                    ? `${filingState.name} only deducts severance above ${usd.format(severance.amount)}.${
                        severance.isOutdated
                          ? ' That figure is from a different year, so check the current one with the state.'
                          : ''
                      }`
                    : 'States treat severance differently. Report it when you file.'}
                </p>
                <select
                  id="field-receivingSeverance"
                  aria-describedby="field-receivingSeverance-hint"
                  value={
                    severance || intake.receivingSeverance === 'none'
                      ? intake.receivingSeverance
                      : 'unsure'
                  }
                  onChange={(e) =>
                    update('receivingSeverance', e.target.value as ClaimIntake['receivingSeverance'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="none">No severance</option>
                  {severance && (
                    <>
                      <option value="under_threshold">
                        Yes — {usd.format(severance.amount)} or less in total
                      </option>
                      <option value="over_threshold">
                        Yes — more than {usd.format(severance.amount)} in total
                      </option>
                    </>
                  )}
                  <option value="unsure">
                    {severance ? 'Yes — unsure of amount/impact' : 'Yes'}
                  </option>
                </select>
              </div>

              {intake.receivingSeverance !== 'none' && (
                <div>
                  <label htmlFor="field-severanceFormat" className="block text-base font-semibold text-slate-800">
                    How is severance being paid?
                  </label>
                  <select
                    id="field-severanceFormat"
                    value={intake.severanceFormat}
                    onChange={(e) =>
                      update('severanceFormat', e.target.value as ClaimIntake['severanceFormat'])
                    }
                    className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                  >
                    <option value="lump_sum">One-time lump sum</option>
                    <option value="continued_payroll">Continued regular payroll checks</option>
                    <option value="na">Not sure yet</option>
                  </select>
                </div>
              )}
            </div>

            <fieldset>
              <legend className="pb-1 text-base font-semibold text-slate-800">
                Are you getting any of these payments?
              </legend>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5 text-base leading-snug text-slate-700">
                <input
                  type="checkbox"
                  checked={intake.receivingPtoPayout}
                  onChange={(e) => update('receivingPtoPayout', e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-navy-700"
                />
                <span>Unused vacation / PTO payout</span>
              </label>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5 text-base leading-snug text-slate-700">
                <input
                  type="checkbox"
                  checked={intake.receivingPension}
                  onChange={(e) => update('receivingPension', e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-navy-700"
                />
                <span>Pension / employer-funded retirement payments</span>
              </label>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5 text-base leading-snug text-slate-700">
                <input
                  type="checkbox"
                  checked={intake.receivingWorkersComp}
                  onChange={(e) => update('receivingWorkersComp', e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-navy-700"
                />
                <span>Workers’ Compensation payments</span>
              </label>
            </fieldset>

            <div className="border-t border-slate-100 pt-5">
              <p id="field-claimStage-label" tabIndex={-1} className="text-base font-semibold focus:outline-none text-slate-800">
                Where are you in the filing process right now?{' '}
                <span className="font-normal text-slate-500">(required)</span>
              </p>
              {showProblems && intake.claimStage === '' && (
                <FieldProblem>
                  Choose where you are in the process. Your steps and deadlines depend on it.
                </FieldProblem>
              )}
              <div role="group" aria-labelledby="field-claimStage-label" className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                {STAGE_OPTIONS.map((opt) => {
                  const active = intake.claimStage === opt.value
                  const isWide = opt.value === 'appealing'
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => update('claimStage', opt.value)}
                      aria-pressed={active}
                      className={`rounded-xl border p-3 text-left transition ${
                        isWide ? 'sm:col-span-2' : ''
                      } ${
                        active
                          ? 'border-navy-600 bg-navy-50 ring-1 ring-navy-600'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <p className="text-base font-semibold leading-snug text-navy-900">{opt.label}</p>
                      <p className="mt-0.5 text-sm text-slate-600">{opt.hint}</p>
                    </button>
                  )
                })}
              </div>

              {intake.claimStage !== '' && intake.claimStage !== 'not_yet' && (
                <div className="mt-4 rounded-xl border border-navy-200 bg-navy-50 p-4">
                  <label
                    htmlFor="field-claimFiledDate"
                    className="block text-base font-semibold text-navy-900"
                  >
                    When did you file your initial claim?
                  </label>
                  <p id="field-claimFiledDate-hint" className="mt-0.5 text-sm text-navy-800">
                    {intake.claimStage === 'reopen_or_additional'
                      ? 'Use the date you first opened the claim you’re reopening. We use it to work out which past pay counts.'
                      : 'It’s on your confirmation page or email. Several of your deadlines are counted from this date.'}
                  </p>
                  <input
                    {...dateInputProps('claimFiledDate', 'field-claimFiledDate-hint')}
                    max={toIsoDate(today)}
                    className="mt-2 rounded-xl border border-navy-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                  />
                  {dateProblem('claimFiledDate')}
                </div>
              )}

              {intake.claimStage !== '' && hasDecision(intake.claimStage) && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <label htmlFor="field-determinationDate" className="block text-base font-semibold text-amber-950">
                    What “determination date” is printed on your notice?
                  </label>
                  <p id="field-determinationDate-hint" className="mt-0.5 text-sm text-amber-900">
                    It may be called the mailing date. Don’t use the day you opened the letter. We use
                    this to work out your appeal deadline.
                  </p>
                  <input
                    {...dateInputProps('determinationDate', 'field-determinationDate-hint')}
                    min={intake.claimFiledDate || undefined}
                    max={toIsoDate(today)}
                    className="mt-2 rounded-xl border border-amber-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-200"
                  />
                  {dateProblem('determinationDate')}
                </div>
              )}

              <div className="mt-5 border-t border-slate-100 pt-5">
                <label htmlFor="field-overpaymentStatus" className="block text-base font-semibold text-slate-800">
                  Do you have a current overpayment with the department?
                </label>
                <p id="field-overpaymentStatus-hint" className="mt-0.5 text-sm text-slate-600">
                  If you owe back past unemployment benefits, it affects how much of each weekly payment you get.
                </p>
                <select
                  id="field-overpaymentStatus"
                  aria-describedby="field-overpaymentStatus-hint"
                  value={intake.overpaymentStatus}
                  onChange={(e) =>
                    update(
                      'overpaymentStatus',
                      e.target.value as ClaimIntake['overpaymentStatus'],
                    )
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="none">No</option>
                  <option value="non_fault">Yes — and it wasn’t my fault (“non-fault”)</option>
                  <option value="fault_or_fraud">Yes — I was found at fault, or it was fraud</option>
                  <option value="unsure">Yes — not sure which type</option>
                </select>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-5">
                <label htmlFor="field-needsBackdate" className="block text-base font-semibold text-slate-800">
                  Do you need to backdate this claim?
                </label>
                <p id="field-needsBackdate-hint" className="mt-0.5 text-sm text-slate-600">
                  Choose Yes if you need your claim to start earlier than the current Sunday–Saturday week.
                </p>
                <select
                  id="field-needsBackdate"
                  aria-describedby="field-needsBackdate-hint"
                  value={intake.needsBackdate}
                  onChange={(e) =>
                    update('needsBackdate', e.target.value as ClaimIntake['needsBackdate'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="no">No</option>
                  <option value="yes">Yes — I need to request backdating</option>
                  <option value="unsure">Not sure</option>
                </select>

                {intake.needsBackdate === 'yes' && (
                  <div className="mt-3 rounded-xl border border-navy-200 bg-navy-50 p-3.5">
                    <label htmlFor="field-backdateTargetDate" className="block text-base font-semibold text-navy-900">
                      What date should it go back to?{' '}
                      <span className="font-normal text-navy-800">(optional)</span>
                    </label>
                    <input
                      {...dateInputProps('backdateTargetDate')}
                      max={toIsoDate(today)}
                      className="mt-1.5 rounded-xl border border-navy-300 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                    />
                    {dateProblem('backdateTargetDate')}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Footer controls */}
        <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center min-h-11 gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center min-h-11 gap-2 rounded-xl bg-navy-700 px-5 py-2.5 text-base font-semibold text-white shadow-sm transition hover:bg-navy-800"
          >
            <span>{step === STEPS.length - 1 ? 'Build my plan' : 'Next step'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
