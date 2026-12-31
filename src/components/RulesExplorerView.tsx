import { useState } from 'react'
import { CheckCircle2, ExternalLink, Phone } from 'lucide-react'
import { formatMonth } from '../rules/freshness'
import { getGlossary } from '../rules/glossary'
import { STATE_REGISTRY } from '../rules/states/registry'
import type { ActionCategory, ActionPriority, StateCode } from '../types/claim'
import { OutOfDateNotice } from './OutOfDateNotice'
import { PhoneText } from './PhoneText'
import { ServiceAlertNotice } from './ServiceAlertNotice'

const CATEGORY_NAMES: Record<ActionCategory, string> = {
  file_online: 'File Online',
  forms_documents: 'Forms & Docs',
  phone_appointment: 'Phone & Appts',
  certification: 'Certifications',
  follow_up_appeal: 'Appeals & Tax',
}

const PRIORITY_NAMES: Record<ActionPriority, string> = {
  critical: 'Critical',
  high: 'High',
  recommended: 'Recommended',
  conditional: 'If needed',
}

export function RulesExplorerView({ today }: { today: Date }) {
  const [selectedCode, setSelectedCode] = useState<StateCode>('PA')
  const packs = Object.values(STATE_REGISTRY).filter((p) => p.code !== 'OTHER')
  const active = STATE_REGISTRY[selectedCode]

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <h1 tabIndex={-1} className="text-2xl font-bold text-navy-900 focus:outline-none">State rules</h1>
        <p className="mt-1 max-w-2xl text-base leading-relaxed text-slate-600">
          Look up deadlines, contact details, and the steps we may put in your plan. Pennsylvania has
          the full guide. For other states, we cover the basics.
        </p>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-600">
          ClaimPath is independent, and no state agency has reviewed this page. Follow the official
          site or your notices if anything differs.
        </p>

        {/* State picker chips */}
        <div role="group" aria-label="Choose a state" className="mt-6 flex flex-wrap gap-2">
          {packs.map((pack) => {
            const isSelected = pack.code === selectedCode
            return (
              <button
                key={pack.code}
                type="button"
                onClick={() => setSelectedCode(pack.code)}
                aria-pressed={isSelected}
                className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                  isSelected
                    ? 'border-navy-700 bg-navy-700 text-white shadow-sm'
                    : pack.coverage === 'full'
                      ? 'border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                }`}
              >
                <span>{pack.name}</span>
                <span className="font-normal">
                  {pack.coverage === 'full' ? 'Full guide' : 'Basics'}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <ServiceAlertNotice alert={active.serviceAlert} />
      <OutOfDateNotice statePack={active} today={today} />

      {/* Active state details */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <h2 className="text-lg font-bold text-navy-900">{active.name}</h2>
            <p className="mt-1 text-sm text-slate-500">{active.agencyName}</p>

            <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">How often you certify</dt>
                <dd className="text-right font-semibold text-navy-900">
                  {active.certificationCadence === undefined
                    ? 'Depends on the state'
                    : active.certificationCadence === 'weekly'
                      ? 'Weekly'
                      : 'Every 2 weeks'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Unpaid waiting week</dt>
                <dd className="text-right font-semibold text-navy-900">
                  {active.waitingWeek === undefined
                    ? 'Depends on the state'
                    : active.waitingWeek
                      ? 'Yes'
                      : 'No'}
                </dd>
              </div>
              {active.workforceRegistrationDays && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Register for job services within</dt>
                  <dd className="font-semibold text-navy-900">{active.workforceRegistrationDays} days</dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Time to appeal a decision</dt>
                <dd className="text-right font-semibold text-navy-900">
                  {active.appealDays ? `${active.appealDays} calendar days` : 'See your notice'}
                </dd>
              </div>
              {active.boardAppealDays && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Time to appeal a hearing decision</dt>
                  <dd className="text-right font-semibold text-navy-900">
                    {active.boardAppealDays} calendar days
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Last checked</dt>
                <dd className="font-semibold text-navy-900">{formatMonth(active.lastVerifiedDate)}</dd>
              </div>
            </dl>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
              <a
                href={active.officialPortalUrl}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-11 items-center justify-between rounded-xl bg-navy-50 px-3 py-2 text-sm font-semibold text-navy-800 hover:bg-navy-100"
              >
                <span>{active.portalName}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
              {active.helplinePhone && (
                <p className="flex min-h-11 items-center gap-2 px-3 text-sm text-slate-700">
                  <Phone className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  <PhoneText>{active.helplinePhone}</PhoneText>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <h2 className="text-lg font-bold text-navy-900">Steps we may include</h2>
            <p className="mt-1 text-sm text-slate-500">
              Your plan only shows the ones that match your answers.
            </p>
            <div className="mt-4 space-y-3">
              {active.actionRules.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                >
                  <h3 className="text-base font-bold text-navy-900">{rule.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    <PhoneText>{rule.summary}</PhoneText>
                  </p>
                  <p className="mt-1.5 text-sm font-medium text-slate-500">When: {rule.timingLabel}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-navy-100 px-2 py-0.5 text-sm font-semibold text-navy-800">
                      {CATEGORY_NAMES[rule.category]}
                    </span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-sm font-semibold text-amber-800">
                      {PRIORITY_NAMES[rule.priority]}
                    </span>
                    {rule.formCode && (
                      <span className="rounded-full bg-teal-100 px-2 py-0.5 text-sm font-semibold text-teal-800">
                        Form: {rule.formCode}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <h2 className="text-lg font-bold text-navy-900">Things that can affect your claim</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {active.eligibilityFlags.map((flag) => (
                <div key={flag.id} className="rounded-xl border border-slate-200 p-3.5">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-navy-500" aria-hidden="true" />
                    <h3 className="text-base font-bold text-navy-900">{flag.title}</h3>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    <PhoneText>{flag.detail}</PhoneText>
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <h2 className="text-lg font-bold text-navy-900">Official sources</h2>
            <p className="mt-1 text-sm text-slate-500">
              Public government websites and state statutes used for {active.name}.
            </p>
            <ul className="mt-4 divide-y divide-slate-200">
              {active.sources.map((src) => (
                <li key={src.url} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-base font-semibold text-navy-800 underline-offset-4 hover:underline"
                    >
                      <span>{src.label}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                    {src.topic && <p className="text-sm text-slate-600">{src.topic}</p>}
                  </div>
                  <span className="shrink-0 text-sm text-slate-500">
                    Verified {formatMonth(src.verifiedDate)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <h2 className="text-lg font-bold text-navy-900">What the official words mean</h2>
            <dl className="mt-3 divide-y divide-slate-200">
              {getGlossary(active).map(({ term, meaning }) => (
                <div key={term} className="gap-x-6 py-3 sm:grid sm:grid-cols-[12rem_1fr]">
                  <dt className="text-base font-semibold text-navy-900">{term}</dt>
                  <dd className="text-base leading-relaxed text-slate-600">{meaning}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </div>
  )
}
