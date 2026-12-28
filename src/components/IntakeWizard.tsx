import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  FileWarning,
  Info,
  ShieldCheck,
  User,
} from 'lucide-react'
import { STATE_OPTIONS } from '../rules/states/registry'
import type { ClaimIntake, ClaimStage, EmploymentType, SeparationReason, StateCode } from '../types/claim'

interface IntakeWizardProps {
  intake: ClaimIntake
  onChange: (next: ClaimIntake) => void
  onComplete: () => void
  onCancel: () => void
}

const STEPS = [
  { id: 0, title: 'Personal & Location', short: 'Location', icon: User },
  { id: 1, title: 'Work & States (18 Mos)', short: 'Work States', icon: Briefcase },
  { id: 2, title: 'Company & Job Info', short: 'Employer', icon: Building2 },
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
    subtext: 'Pick the closest reason your employer gave — PA UC looks closely at each category.',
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
  { value: 'federal', label: 'Federal civilian (UCFE)', hint: 'USPS, VA, federal agency, etc.' },
  { value: 'military', label: 'Military / Veteran (UCX)', hint: 'Recently separated active duty' },
  { value: 'self_employed_1099', label: '1099 / Self-employed only', hint: 'Independent contractor or business owner' },
  { value: 'unsure', label: 'Unsure', hint: 'We’ll include steps to verify' },
]

const STAGE_OPTIONS: Array<{ value: ClaimStage; label: string; hint: string }> = [
  { value: 'not_yet', label: 'Haven’t filed yet', hint: 'Starting from scratch' },
  {
    value: 'reopen_or_additional',
    label: 'Need to reopen my claim or file an additional',
    hint: 'Already have a benefit year from the last 12 months',
  },
  { value: 'initial_submitted', label: 'Submitted initial claim', hint: 'Waiting for determination / first payments' },
  { value: 'got_determination', label: 'Got a Determination notice', hint: 'Reviewing UC-44F or eligibility decision' },
  { value: 'appealing', label: 'Filing or awaiting an appeal', hint: 'Preparing for a UC Referee hearing' },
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

export function IntakeWizard({ intake, onChange, onComplete, onCancel }: IntakeWizardProps) {
  const [step, setStep] = useState(0)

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

  const isMultiStatePreview =
    intake.residenceState !== intake.primaryWorkState || intake.otherWorkStates.length > 0

  const handleNext = () => {
    if (step < STEPS.length - 1) {
      setStep(step + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      onComplete()
    }
  }

  const handleBack = () => {
    if (step > 0) {
      setStep(step - 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      onCancel()
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Privacy note */}
      <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
        <span>
          <strong>Privacy-first:</strong> Everything saves locally in your browser. Please do{' '}
          <strong>not</strong> enter your SSN, bank numbers, or passwords.
        </span>
      </div>

      {/* Stepper */}
      <div className="mb-6 grid grid-cols-4 gap-2">
        {STEPS.map((s) => {
          const Icon = s.icon
          const isCurrent = step === s.id
          const isPast = step > s.id
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition sm:flex-row sm:justify-center sm:gap-2 sm:px-3 ${
                isCurrent
                  ? 'border-navy-600 bg-navy-700 text-white shadow-sm'
                  : isPast
                    ? 'border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-100'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
              }`}
            >
              {isPast ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
              ) : (
                <Icon className="h-4 w-4 shrink-0" />
              )}
              <span className="text-[11px] font-semibold sm:text-xs">{s.short}</span>
            </button>
          )
        })}
      </div>

      {/* Form Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-8">
        <div className="border-b border-slate-100 pb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Step {step + 1} of {STEPS.length}
          </p>
          <h2 className="mt-1 text-xl font-bold text-navy-900 sm:text-2xl">{STEPS[step].title}</h2>
        </div>

        {/* STEP 1: Personal & Location */}
        {step === 0 && (
          <div className="mt-6 space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  First name <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <p className="mt-0.5 text-xs text-slate-500">Just used to label your printable packet.</p>
                <input
                  type="text"
                  value={intake.firstName}
                  onChange={(e) => update('firstName', e.target.value)}
                  placeholder="e.g. Jordan"
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  State where you currently live
                </label>
                <p className="mt-0.5 text-xs text-slate-500">Helps check interstate &amp; workforce offices.</p>
                <select
                  value={intake.residenceState}
                  onChange={(e) => update('residenceState', e.target.value as StateCode)}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  {STATE_OPTIONS.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name} {s.fullRules ? '(Full Rules)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {intake.residenceState === 'PA' && (
              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  PA County <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <p className="mt-0.5 text-xs text-slate-500">
                  Included on your prep sheet when looking up your nearest PA CareerLink® office.
                </p>
                <input
                  type="text"
                  list="pa-counties"
                  value={intake.county}
                  onChange={(e) => update('county', e.target.value)}
                  placeholder="Type or choose county (e.g. Allegheny, Philadelphia)"
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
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
                <label className="block text-sm font-semibold text-slate-800">
                  Do you have an unexpired photo ID?
                </label>
                <select
                  value={intake.hasValidId}
                  onChange={(e) => update('hasValidId', e.target.value as ClaimIntake['hasValidId'])}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="yes">Yes — valid driver’s license, state ID, or passport</option>
                  <option value="expired_or_missing">No / expired / misplaced</option>
                  <option value="unsure">Not sure</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  How would you prefer to be paid?
                </label>
                <select
                  value={intake.prefersDirectDeposit}
                  onChange={(e) =>
                    update('prefersDirectDeposit', e.target.value as ClaimIntake['prefersDirectDeposit'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="direct_deposit">Direct Deposit to bank account (fastest)</option>
                  <option value="debit_card">State-issued debit card</option>
                  <option value="unsure">Not sure yet</option>
                </select>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Work authorization status
                </label>
                <select
                  value={intake.workAuthorization}
                  onChange={(e) =>
                    update('workAuthorization', e.target.value as ClaimIntake['workAuthorization'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="citizen">U.S. Citizen</option>
                  <option value="work_authorized">Authorized non-citizen (EAD / Green Card / Visa)</option>
                  <option value="unsure">Prefer not to say / unsure</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Preferred language
                </label>
                <select
                  value={intake.preferredLanguage}
                  onChange={(e) =>
                    update('preferredLanguage', e.target.value as ClaimIntake['preferredLanguage'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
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
              <label className="block text-sm font-semibold text-slate-800">
                Primary state where you worked most recently
              </label>
              <p className="mt-0.5 text-xs text-slate-500">
                Check Box 15 on your W-2 if you worked remotely — that shows where payroll taxes were paid.
              </p>
              <select
                value={intake.primaryWorkState}
                onChange={(e) => {
                  const nextPrimary = e.target.value as StateCode
                  onChange({
                    ...intake,
                    primaryWorkState: nextPrimary,
                    otherWorkStates: intake.otherWorkStates.filter((s) => s !== nextPrimary),
                  })
                }}
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
              >
                {STATE_OPTIONS.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name} {s.fullRules ? '(Full Rules)' : '(Routing Mode)'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800">
                Did you work in any OTHER states in the last 18 months?
              </label>
              <p className="mt-0.5 text-xs text-slate-500">
                Select all that apply — triggers Combined Wage Claim (CWC) routing if more than one state.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {STATE_OPTIONS.filter((s) => s.code !== intake.primaryWorkState).map((state) => {
                  const selected = intake.otherWorkStates.includes(state.code)
                  return (
                    <button
                      key={state.code}
                      type="button"
                      onClick={() => toggleOtherState(state.code)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? 'border-navy-600 bg-navy-700 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-navy-300 hover:bg-navy-50'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {state.code === 'OTHER' ? 'Another state' : `${state.name} (${state.code})`}
                    </button>
                  )
                })}
              </div>
              {isMultiStatePreview && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                  <span>
                    <strong>Interstate / Multi-State routing active!</strong> Your Action Plan will
                    explain which state to file in first, Liable vs. Residence state rules, and
                    whether to request a Combined Wage Claim.
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800">
                Type of employment (most recent / main job)
              </label>
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                {EMPLOYMENT_OPTIONS.map((opt) => {
                  const active = intake.employmentType === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => update('employmentType', opt.value)}
                      className={`rounded-xl border p-3 text-left transition ${
                        active
                          ? 'border-navy-600 bg-navy-50 ring-1 ring-navy-600'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <p className="text-sm font-semibold text-navy-900">{opt.label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{opt.hint}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Weeks worked over the last ~15 months
                </label>
                <p className="mt-0.5 text-xs text-slate-500">PA typically requires 18+ credit weeks.</p>
                <select
                  value={intake.weeksWorkedInBaseYear}
                  onChange={(e) =>
                    update('weeksWorkedInBaseYear', e.target.value as ClaimIntake['weeksWorkedInBaseYear'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="18_plus">18 or more weeks</option>
                  <option value="under_18">Fewer than 18 weeks</option>
                  <option value="unsure">Not sure</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Work arrangement
                </label>
                <p className="mt-0.5 text-xs text-slate-500">Helps flag remote-work W-2 state checks.</p>
                <select
                  value={intake.workArrangement}
                  onChange={(e) =>
                    update('workArrangement', e.target.value as ClaimIntake['workArrangement'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="onsite">On-site in my home state</option>
                  <option value="remote_same_state">Remote (company in same state)</option>
                  <option value="remote_different_state">Remote (company in another state)</option>
                  <option value="commuted_across_border">Commuted across state border</option>
                </select>
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Check any that also apply
              </p>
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
                <label key={item.key} className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={intake[item.key]}
                    onChange={(e) => update(item.key, e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-navy-700 focus:ring-navy-500"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* STEP 3: Employer & Job Info */}
        {step === 2 && (
          <div className="mt-6 space-y-6">
            <p className="text-xs text-slate-500">
              All text fields below are optional — adding them fills out your printable Phone Call Prep Kit so you aren’t scrambling for details.
            </p>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Most recent company name
                </label>
                <input
                  type="text"
                  value={intake.companyName}
                  onChange={(e) => update('companyName', e.target.value)}
                  placeholder="e.g. Keystone Manufacturing LLC"
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Company city &amp; state
                </label>
                <input
                  type="text"
                  value={intake.companyLocation}
                  onChange={(e) => update('companyLocation', e.target.value)}
                  placeholder="e.g. Harrisburg, PA"
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label className="block text-sm font-semibold text-slate-800">Job title</label>
                <input
                  type="text"
                  value={intake.jobTitle}
                  onChange={(e) => update('jobTitle', e.target.value)}
                  placeholder="e.g. Shift Lead"
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800">Start date</label>
                <input
                  type="date"
                  value={intake.startDate}
                  onChange={(e) => update('startDate', e.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800">Last day worked</label>
                <input
                  type="date"
                  value={intake.lastDayWorked}
                  onChange={(e) => update('lastDayWorked', e.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800">
                Do you have your employer’s FEIN (Federal Employer ID #) or PA UC Account #?
              </label>
              <p className="mt-0.5 text-xs text-slate-500">
                Found in Box b of your W-2. Do NOT enter the number here — just tell us if you have it handy.
              </p>
              <select
                value={intake.feinStatus}
                onChange={(e) => update('feinStatus', e.target.value as ClaimIntake['feinStatus'])}
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
              >
                <option value="yes">Yes — I have it written down</option>
                <option value="on_w2">I can grab it from my W-2 / pay stub</option>
                <option value="no_unsure">No — I don’t know where to find it</option>
              </select>
            </div>

            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={intake.multipleEmployersLast18Months}
                  onChange={(e) => update('multipleEmployersLast18Months', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-navy-700 focus:ring-navy-500"
                />
                <span>I had more than one employer in the last 18 months</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={intake.hasSeparationNotice}
                  onChange={(e) => update('hasSeparationNotice', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-navy-700 focus:ring-navy-500"
                />
                <span>I received a written termination/layoff notice or exit letter</span>
              </label>
            </div>
          </div>
        )}

        {/* STEP 4: Reason for Separation & Status */}
        {step === 3 && (
          <div className="mt-6 space-y-6">
            <div>
              <label className="block text-sm font-semibold text-slate-800">
                How did your job end (or change)?
              </label>
              <p className="mt-0.5 text-xs text-slate-500">
                This shapes eligibility heads-up notes, documentation, and whether to prepare a written timeline.
              </p>
              <div className="mt-4 space-y-5">
                {SEPARATION_GROUPS.map((group) => (
                  <div key={group.heading}>
                    <div className="mb-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        {group.heading}
                      </h3>
                      <p className="text-[11px] text-slate-500">{group.subtext}</p>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {group.options.map((opt) => {
                        const active = intake.separationReason === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => update('separationReason', opt.value)}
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
                            <p className="text-[13px] font-semibold leading-snug text-navy-900">
                              {opt.label}
                            </p>
                            <p className="mt-1 text-[11px] leading-snug text-slate-500">
                              {opt.hint}
                            </p>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Are you receiving severance pay?
                </label>
                <p className="mt-0.5 text-xs text-slate-500">
                  PA exempts severance below 40% of the statewide avg annual wage.
                </p>
                <select
                  value={intake.receivingSeverance}
                  onChange={(e) =>
                    update('receivingSeverance', e.target.value as ClaimIntake['receivingSeverance'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="none">No severance</option>
                  <option value="under_threshold">Yes — modest (under ~$28k)</option>
                  <option value="over_threshold">Yes — larger (over ~$28k)</option>
                  <option value="unsure">Yes — unsure of amount/impact</option>
                </select>
              </div>

              {intake.receivingSeverance !== 'none' && (
                <div>
                  <label className="block text-sm font-semibold text-slate-800">
                    How is severance being paid?
                  </label>
                  <select
                    value={intake.severanceFormat}
                    onChange={(e) =>
                      update('severanceFormat', e.target.value as ClaimIntake['severanceFormat'])
                    }
                    className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                  >
                    <option value="lump_sum">One-time lump sum</option>
                    <option value="continued_payroll">Continued regular payroll checks</option>
                    <option value="na">Not sure yet</option>
                  </select>
                </div>
              )}
            </div>

            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Other payments to report
              </p>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={intake.receivingPtoPayout}
                  onChange={(e) => update('receivingPtoPayout', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-navy-700 focus:ring-navy-500"
                />
                <span>Unused vacation / PTO payout</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={intake.receivingPension}
                  onChange={(e) => update('receivingPension', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-navy-700 focus:ring-navy-500"
                />
                <span>Pension / employer-funded retirement payments</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={intake.receivingWorkersComp}
                  onChange={(e) => update('receivingWorkersComp', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-navy-700 focus:ring-navy-500"
                />
                <span>Workers’ Compensation payments</span>
              </label>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <label className="block text-sm font-semibold text-slate-800">
                Where are you in the filing process right now?
              </label>
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                {STAGE_OPTIONS.map((opt) => {
                  const active = intake.claimStage === opt.value
                  const isWide = opt.value === 'appealing'
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => update('claimStage', opt.value)}
                      className={`rounded-xl border p-3 text-left transition ${
                        isWide ? 'sm:col-span-2' : ''
                      } ${
                        active
                          ? 'border-navy-600 bg-navy-50 ring-1 ring-navy-600'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <p className="text-sm font-semibold text-navy-900">{opt.label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{opt.hint}</p>
                    </button>
                  )
                })}
              </div>

              {(intake.claimStage === 'got_determination' || intake.claimStage === 'appealing') && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <label className="block text-sm font-semibold text-amber-950">
                    Determination Date printed on your notice
                  </label>
                  <p className="mt-0.5 text-xs text-amber-900/80">
                    Use the mailing / determination date (not the day you opened the letter) so we
                    can calculate your exact PA 21-day appeal deadline.
                  </p>
                  <input
                    type="date"
                    value={intake.determinationDate}
                    onChange={(e) => update('determinationDate', e.target.value)}
                    className="mt-2 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-200"
                  />
                </div>
              )}

              <div className="mt-5 border-t border-slate-100 pt-5">
                <label className="block text-sm font-semibold text-slate-800">
                  Do you have a current overpayment with the department?
                </label>
                <p className="mt-0.5 text-xs text-slate-500">
                  An existing balance (non-fault vs. fault) affects how weekly benefits are paid or
                  offset while your claim is open.
                </p>
                <select
                  value={intake.overpaymentStatus}
                  onChange={(e) =>
                    update(
                      'overpaymentStatus',
                      e.target.value as ClaimIntake['overpaymentStatus'],
                    )
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="none">No</option>
                  <option value="non_fault">Yes — Non-fault overpayment</option>
                  <option value="fault_or_fraud">Yes — Fault / fraud overpayment</option>
                  <option value="unsure">Yes — Not sure which type</option>
                </select>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-5">
                <label className="block text-sm font-semibold text-slate-800">
                  Do you need to backdate this claim?
                </label>
                <p className="mt-0.5 text-xs text-slate-500">
                  Select Yes if you are trying to start your claim (or catch up on missed weeks)
                  from an earlier date than this current Sunday–Saturday week.
                </p>
                <select
                  value={intake.needsBackdate}
                  onChange={(e) =>
                    update('needsBackdate', e.target.value as ClaimIntake['needsBackdate'])
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  <option value="no">No</option>
                  <option value="yes">Yes — I need to request backdating</option>
                  <option value="unsure">Not sure</option>
                </select>

                {intake.needsBackdate === 'yes' && (
                  <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5">
                    <label className="block text-xs font-semibold text-sky-950">
                      Target earlier date / week you want backdated to{' '}
                      <span className="font-normal text-sky-800">(optional)</span>
                    </label>
                    <input
                      type="date"
                      value={intake.backdateTargetDate}
                      onChange={(e) => update('backdateTargetDate', e.target.value)}
                      className="mt-1.5 rounded-xl border border-sky-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-200"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Footer controls */}
        <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{step === 0 ? 'Back to Start' : 'Previous'}</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-2 rounded-xl bg-navy-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800"
          >
            <span>{step === STEPS.length - 1 ? 'Build My Action Plan' : 'Next Step'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
