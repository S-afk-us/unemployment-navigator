import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Globe2,
  Lock,
  Pencil,
  PhoneCall,
  Printer,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react'
import { addDays, toIsoDate } from '../rules/dateUtils'
import { STATE_OPTIONS } from '../rules/states/registry'
import type { ClaimIntake } from '../types/claim'
import { DEFAULT_INTAKE } from '../types/claim'

interface WelcomeViewProps {
  hasSavedPlan: boolean
  hasSavedData: boolean
  onOpenIntake: () => void
  onStartOver: () => void
  onResumePlan: () => void
  onLoadSample: (sample: ClaimIntake) => void
  onOpenRules: () => void
}

/** The usual answers, so the examples show a finished plan with nothing skipped. */
const TYPICAL_ANSWERS: ClaimIntake = {
  ...DEFAULT_INTAKE,
  hasValidId: 'yes',
  prefersDirectDeposit: 'direct_deposit',
  workAuthorization: 'citizen',
  workArrangement: 'onsite',
  employmentType: 'w2',
  weeksWorkedInBaseYear: '18_plus',
  feinStatus: 'on_w2',
}

/** Counted from today, so the examples' deadlines never go out of date. */
const daysAgo = (days: number) => toIsoDate(addDays(new Date(), -days))

const SAMPLE_SCENARIOS: Array<{
  id: string
  title: string
  description: string
  intake: ClaimIntake
}> = [
  {
    id: 'pa-layoff',
    title: 'Laid off in Pennsylvania',
    description: 'Lived & worked in Pennsylvania, laid off due to restructuring, no severance.',
    intake: {
      ...TYPICAL_ANSWERS,
      firstName: 'Jordan',
      residenceState: 'PA',
      county: 'Allegheny',
      primaryWorkState: 'PA',
      companyName: 'Keystone Manufacturing LLC',
      companyLocation: 'Pittsburgh, PA',
      jobTitle: 'Operations Coordinator',
      startDate: '2023-04-10',
      lastDayWorked: daysAgo(11),
      separationReason: 'layoff',
      hasSeparationNotice: true,
      claimStage: 'not_yet',
    },
  },
  {
    id: 'pa-nj-interstate',
    title: 'Lives in PA, worked in NJ and PA',
    description: 'Two work states in the last 18 months, so wages from both may count toward one claim.',
    intake: {
      ...TYPICAL_ANSWERS,
      firstName: 'Sam',
      residenceState: 'PA',
      county: 'Bucks',
      primaryWorkState: 'PA',
      otherWorkStates: ['NJ'],
      workArrangement: 'commuted_across_border',
      multipleEmployersLast18Months: true,
      companyName: 'Delaware Valley Logistics',
      companyLocation: 'Bensalem, PA',
      jobTitle: 'Supply Chain Analyst',
      startDate: daysAgo(480),
      lastDayWorked: daysAgo(8),
      feinStatus: 'yes',
      separationReason: 'contract_ended',
      claimStage: 'not_yet',
    },
  },
  {
    id: 'pa-fired-sev',
    title: 'Fired, and got a decision notice',
    description: 'Let go over performance, unsure about severance, with 21 days to appeal the decision.',
    intake: {
      ...TYPICAL_ANSWERS,
      firstName: 'Alex',
      residenceState: 'PA',
      county: 'Montgomery',
      primaryWorkState: 'PA',
      companyName: 'PennTech Solutions Inc.',
      companyLocation: 'King of Prussia, PA',
      jobTitle: 'Customer Support Lead',
      startDate: '2022-02-14',
      lastDayWorked: daysAgo(29),
      separationReason: 'fired_unsatisfactory_performance',
      receivingSeverance: 'unsure',
      severanceFormat: 'lump_sum',
      claimStage: 'got_determination',
      claimFiledDate: daysAgo(27),
      determinationDate: daysAgo(11),
    },
  },
]

const SECONDARY_BUTTON =
  'inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-700 transition hover:bg-slate-50'

export function WelcomeView({
  hasSavedPlan,
  hasSavedData,
  onOpenIntake,
  onStartOver,
  onResumePlan,
  onLoadSample,
  onOpenRules,
}: WelcomeViewProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Hero */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-card">
        <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <h1
              tabIndex={-1}
              className="text-3xl font-extrabold tracking-tight text-navy-900 [text-wrap:balance] focus:outline-none sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
            >
              Know every step to file for unemployment — without the guesswork.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
              Answer a few plain-English questions about where you worked, your employer, and how
              you left. ClaimPath builds a personalized checklist of official state portals, forms,
              phone calls, deadlines, and documents to gather.
            </p>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
              Pennsylvania has the full step-by-step guide. Other states get the basics and a link to
              the official site.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={hasSavedPlan ? onResumePlan : onOpenIntake}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-navy-700 px-5 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-navy-800"
              >
                <span>
                  {hasSavedPlan
                    ? 'Resume saved plan'
                    : hasSavedData
                      ? 'Continue my answers'
                      : 'Start my action plan'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              {hasSavedPlan && (
                <button type="button" onClick={onOpenIntake} className={SECONDARY_BUTTON}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  <span>Edit my answers</span>
                </button>
              )}

              {hasSavedData && (
                <button type="button" onClick={onStartOver} className={SECONDARY_BUTTON}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Start over</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenRules}
                className="inline-flex min-h-12 items-center px-1 text-base font-semibold text-navy-700 underline-offset-4 hover:underline"
              >
                See the state rules
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
                No account, and your answers stay on this device
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Printer className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
                Printable plan & phone script
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe2 className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
                Helps if you worked in more than one state
              </span>
            </div>
          </div>

          {/* Right summary card */}
          <div className="lg:col-span-5">
            <div className="border-t border-slate-200 pt-7 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <h2 className="text-lg font-bold text-navy-900">
                What your plan includes
              </h2>
              <ul className="mt-4 space-y-3.5">
                {[
                  {
                    icon: Globe2,
                    title: 'Which state to file in',
                    desc: 'Covers remote work, commuting across a state line, and jobs in more than one state.',
                  },
                  {
                    icon: ClipboardList,
                    title: 'Step-by-step action checklist',
                    desc: 'Filing, PA CareerLink® registration, weekly certifications, and the letters to watch for.',
                  },
                  {
                    icon: PhoneCall,
                    title: 'Phone prep kit & scripts',
                    desc: 'Official phone numbers, what to say, and a call log you can print and fill in.',
                  },
                  {
                    icon: CheckCircle2,
                    title: 'Eligibility & deadline heads-up',
                    desc: 'What quitting, being fired, or severance can mean for your claim, and when an appeal is due.',
                  },
                ].map((feature) => {
                  const Icon = feature.icon
                  return (
                    <li key={feature.title} className="flex items-start gap-3">
                      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-navy-600" aria-hidden="true" />
                      <div>
                        <p className="text-base font-semibold text-navy-900">{feature.title}</p>
                        <p className="text-sm leading-relaxed text-slate-600">{feature.desc}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </div>

        {/* Privacy & Disclaimer strip */}
        <div className="border-t border-amber-200/80 bg-amber-50/70 px-6 py-3.5 sm:px-10">
          <div className="flex flex-col gap-2 text-sm leading-relaxed text-amber-950 sm:flex-row sm:items-center sm:gap-3">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <p>
              <strong className="font-semibold">Independent Guide (Not a Government Agency):</strong>{' '}
              ClaimPath does not submit claims on your behalf and does not provide legal advice.{' '}
              <strong className="font-semibold">Never enter your SSN, bank account, routing numbers, or portal passwords here</strong>{' '}
              — keep those ready solely for the official <span className="font-semibold">.gov</span> website.
            </p>
          </div>
        </div>
      </section>

      {/* Try a sample scenario */}
      <section className="mt-10">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-bold text-navy-900">Try a realistic example first</h2>
            <p className="text-base text-slate-600">
              See what a finished plan looks like before you answer any questions.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {SAMPLE_SCENARIOS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => onLoadSample(sample.intake)}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-card transition hover:border-navy-300 hover:shadow-elevated"
            >
              <div>
                <h3 className="text-base font-bold text-navy-900">{sample.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {sample.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-navy-700 underline-offset-4 group-hover:underline">
                <span>See this plan</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Multi-state coverage */}
      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-navy-900">States we cover</h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Pennsylvania has the full guide. For the others, we cover the basics and link to the official site.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenRules}
            className="min-h-11 shrink-0 text-left text-base font-semibold text-navy-700 underline underline-offset-4"
          >
            See each state’s rules
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {STATE_OPTIONS.filter((s) => s.code !== 'OTHER').map((state) => (
            <div
              key={state.code}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${
                state.fullRules
                  ? 'border-teal-300 bg-teal-50 text-teal-900 font-semibold'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${state.fullRules ? 'bg-teal-600' : 'bg-slate-400'}`}
              />
              <span>
                {state.name} ({state.code})
              </span>
              <span className="text-sm font-normal">
                {state.fullRules ? 'Full guide' : 'Basics'}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
