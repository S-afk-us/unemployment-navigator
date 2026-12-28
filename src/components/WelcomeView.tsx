import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Globe2,
  Lock,
  PhoneCall,
  Printer,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { STATE_OPTIONS } from '../rules/states/registry'
import type { ClaimIntake } from '../types/claim'
import { DEFAULT_INTAKE } from '../types/claim'

interface WelcomeViewProps {
  hasSavedProgress: boolean
  onStartFresh: () => void
  onResumePlan: () => void
  onLoadSample: (sample: ClaimIntake) => void
  onOpenRules: () => void
}

const SAMPLE_SCENARIOS: Array<{
  id: string
  badge: string
  title: string
  description: string
  intake: ClaimIntake
}> = [
  {
    id: 'pa-layoff',
    badge: 'Most common',
    title: 'PA Layoff (Standard W-2)',
    description: 'Lived & worked in Pennsylvania, laid off due to restructuring, no severance.',
    intake: {
      ...DEFAULT_INTAKE,
      firstName: 'Jordan',
      residenceState: 'PA',
      county: 'Allegheny',
      primaryWorkState: 'PA',
      companyName: 'Keystone Manufacturing LLC',
      companyLocation: 'Pittsburgh, PA',
      jobTitle: 'Operations Coordinator',
      startDate: '2023-04-10',
      lastDayWorked: '2026-12-18',
      feinStatus: 'on_w2',
      separationReason: 'layoff',
      hasSeparationNotice: true,
      claimStage: 'not_yet',
    },
  },
  {
    id: 'pa-nj-interstate',
    badge: 'Multi-state',
    title: 'PA Resident, Worked in NJ + PA',
    description: 'Two work states in the last 18 months — triggers Combined Wage Claim routing.',
    intake: {
      ...DEFAULT_INTAKE,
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
      startDate: '2025-09-01',
      lastDayWorked: '2026-12-21',
      feinStatus: 'yes',
      separationReason: 'contract_ended',
      claimStage: 'not_yet',
    },
  },
  {
    id: 'pa-fired-sev',
    badge: 'Complex / Appeal',
    title: 'PA Fired + Determination Notice',
    description: 'Performance termination with severance question and an active 21-day appeal clock.',
    intake: {
      ...DEFAULT_INTAKE,
      firstName: 'Alex',
      residenceState: 'PA',
      county: 'Montgomery',
      primaryWorkState: 'PA',
      companyName: 'PennTech Solutions Inc.',
      companyLocation: 'King of Prussia, PA',
      jobTitle: 'Customer Support Lead',
      startDate: '2022-02-14',
      lastDayWorked: '2026-11-30',
      feinStatus: 'on_w2',
      separationReason: 'fired_unsatisfactory_performance',
      receivingSeverance: 'unsure',
      severanceFormat: 'lump_sum',
      claimStage: 'got_determination',
      determinationDate: '2026-12-18',
    },
  },
]

export function WelcomeView({
  hasSavedProgress,
  onStartFresh,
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
            <div className="inline-flex items-center gap-2 rounded-full bg-navy-50 px-3 py-1 text-xs font-semibold text-navy-700 ring-1 ring-inset ring-navy-200">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Built for Pennsylvania first — designed to scale nationwide</span>
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              Know every step to file for unemployment — without the guesswork.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
              Answer a few plain-English questions about where you worked, your employer, and how
              you left. ClaimPath builds a personalized checklist of official state portals, forms,
              phone calls, deadlines, and documents to gather — right in your browser.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartFresh}
                className="inline-flex items-center gap-2 rounded-xl bg-navy-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-2"
              >
                <span>{hasSavedProgress ? 'Edit My Info & Start Over' : 'Start My Action Plan'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              {hasSavedProgress && (
                <button
                  type="button"
                  onClick={onResumePlan}
                  className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-5 py-3 text-sm font-semibold text-teal-800 transition hover:bg-teal-100"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Resume Saved Plan</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenRules}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-navy-800"
              >
                <span>Inspect PA Rulebook</span>
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-emerald-600" />
                No account, no backend, no data uploaded
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Printer className="h-3.5 w-3.5 text-navy-600" />
                Printable prep packet & phone script
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe2 className="h-3.5 w-3.5 text-teal-600" />
                Multi-state / Combined Wage Claim routing
              </span>
            </div>
          </div>

          {/* Right summary card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                What your plan includes
              </h2>
              <ul className="mt-4 space-y-3.5">
                {[
                  {
                    icon: Globe2,
                    color: 'bg-navy-100 text-navy-700',
                    title: 'Which state portal to file on',
                    desc: 'Detects border commuters, remote work, and multi-state Combined Wage Claims.',
                  },
                  {
                    icon: ClipboardList,
                    color: 'bg-teal-100 text-teal-700',
                    title: 'Step-by-step action checklist',
                    desc: 'Initial filing, PA CareerLink® registration, UC-44F review, weekly certifications & forms.',
                  },
                  {
                    icon: PhoneCall,
                    color: 'bg-amber-100 text-amber-700',
                    title: 'Phone prep kit & scripts',
                    desc: 'Official helpline numbers, automated PAT line, talking points, and call-log sheet.',
                  },
                  {
                    icon: CheckCircle2,
                    color: 'bg-emerald-100 text-emerald-700',
                    title: 'Eligibility & deadline heads-up',
                    desc: 'Quit vs. fired vs. layoff notes, severance rules, waiting week, and 21-day appeal math.',
                  },
                ].map((feature) => {
                  const Icon = feature.icon
                  return (
                    <li key={feature.title} className="flex items-start gap-3">
                      <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${feature.color}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-navy-900">{feature.title}</p>
                        <p className="text-xs leading-relaxed text-slate-600">{feature.desc}</p>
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
          <div className="flex flex-col gap-2 text-xs leading-relaxed text-amber-950 sm:flex-row sm:items-center sm:gap-3">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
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
            <p className="text-sm text-slate-600">
              Great for previewing how the rules engine adapts (or reviewing flows with a PA UC expert).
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
                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 group-hover:bg-navy-50 group-hover:text-navy-700">
                  {sample.badge}
                </span>
                <h3 className="mt-3 text-base font-bold text-navy-900">{sample.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {sample.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-navy-700 group-hover:gap-2 transition-all">
                <span>Preview action plan</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Multi-state coverage */}
      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-navy-900">State Rules Coverage</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Built on a pluggable rules architecture so new states can be added as standalone data modules.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenRules}
            className="text-xs font-semibold text-navy-700 underline-offset-4 hover:underline"
          >
            View architecture &amp; PA rulebook →
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {STATE_OPTIONS.filter((s) => s.code !== 'OTHER').map((state) => (
            <div
              key={state.code}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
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
              <span className="text-[10px] uppercase tracking-wide opacity-75">
                {state.fullRules ? 'Full Rules' : 'Routing'}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
