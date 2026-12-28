import { useState } from 'react'
import {
  CheckCircle2,
  Code2,
  ExternalLink,
  Layers,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { STATE_REGISTRY } from '../rules/states/registry'
import type { StateCode } from '../types/claim'

const CATEGORY_NAMES: Record<string, string> = {
  file_online: 'File Online',
  forms_documents: 'Forms & Docs',
  phone_appointment: 'Phone & Appts',
  certification: 'Certifications',
  follow_up_appeal: 'Appeals & Tax',
}

export function RulesExplorerView() {
  const [selectedCode, setSelectedCode] = useState<StateCode>('PA')
  const packs = Object.values(STATE_REGISTRY).filter((p) => p.code !== 'OTHER')
  const active = STATE_REGISTRY[selectedCode]

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-navy-50 px-2.5 py-0.5 text-[11px] font-semibold text-navy-700">
              <Layers className="h-3.5 w-3.5" />
              <span>Pluggable Multi-State Rules Engine</span>
            </div>
            <h1 className="mt-2 text-2xl font-bold text-navy-900">State Rules Explorer</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Every state’s links, phone numbers, waiting weeks, appeal windows, forms, and
              eligibility rules live inside isolated data modules — ideal for reviewing PA details
              with your domain expert and adding new states later without touching UI code.
            </p>
          </div>
        </div>

        {/* State picker chips */}
        <div className="mt-6 flex flex-wrap gap-2">
          {packs.map((pack) => {
            const isSelected = pack.code === selectedCode
            return (
              <button
                key={pack.code}
                type="button"
                onClick={() => setSelectedCode(pack.code)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  isSelected
                    ? 'border-navy-700 bg-navy-700 text-white shadow-sm'
                    : pack.coverage === 'full'
                      ? 'border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                }`}
              >
                <span>
                  {pack.name} ({pack.code})
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[9px] uppercase tracking-wider ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : pack.coverage === 'full'
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {pack.coverage === 'full' ? 'Full' : 'Routing'}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Active state details */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-navy-900">{active.name}</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  active.coverage === 'full'
                    ? 'bg-teal-100 text-teal-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {active.coverage === 'full' ? 'Full Rulepack' : 'Routing Only'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">{active.agencyName}</p>

            <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Certification cadence</dt>
                <dd className="font-semibold capitalize text-navy-900">{active.certificationCadence}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Unpaid waiting week</dt>
                <dd className="font-semibold text-navy-900">{active.waitingWeek ? 'Yes' : 'No'}</dd>
              </div>
              {active.workforceRegistrationDays && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Workforce reg. deadline</dt>
                  <dd className="font-semibold text-navy-900">{active.workforceRegistrationDays} days</dd>
                </div>
              )}
              {active.appealDays && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Initial appeal window</dt>
                  <dd className="font-semibold text-navy-900">{active.appealDays} calendar days</dd>
                </div>
              )}
              {active.boardAppealDays && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Board appeal window</dt>
                  <dd className="font-semibold text-navy-900">{active.boardAppealDays} calendar days</dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Last verified</dt>
                <dd className="font-semibold tabular-nums text-navy-900">{active.lastVerifiedDate}</dd>
              </div>
            </dl>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
              <a
                href={active.officialPortalUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-xl bg-navy-50 px-3 py-2 text-xs font-semibold text-navy-800 hover:bg-navy-100"
              >
                <span>{active.portalName}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
              {active.helplinePhone && (
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <Phone className="h-3.5 w-3.5 text-slate-500" />
                  <span className="font-semibold">{active.helplinePhone}</span>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900">
              <ShieldCheck className="h-4 w-4 text-amber-700" />
              <span>Reviewer Note</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-amber-950">{active.reviewerNote}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-slate-100">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-300">
              <Code2 className="h-4 w-4" />
              <span>How to add a new state</span>
            </div>
            <ol className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
              <li>1. Duplicate <code className="rounded bg-slate-800 px-1 py-0.5 text-teal-200">src/rules/states/PA.ts</code> → e.g. <code className="rounded bg-slate-800 px-1 py-0.5 text-teal-200">NJ.ts</code></li>
              <li>2. Update portal URLs, helplines, waiting week, appeal days, and form codes.</li>
              <li>3. Register it inside <code className="rounded bg-slate-800 px-1 py-0.5 text-teal-200">src/rules/states/registry.ts</code>.</li>
              <li>4. Every intake question, router, checklist, and printable kit adapts automatically!</li>
            </ol>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-navy-900">
                Action Rules ({active.actionRules.length})
              </h3>
              <span className="text-xs text-slate-500">Evaluated dynamically from intake answers</span>
            </div>
            <div className="mt-4 space-y-3">
              {active.actionRules.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                      {rule.id}
                    </span>
                    <span className="rounded-full bg-navy-100 px-2 py-0.5 text-[10px] font-semibold text-navy-800">
                      {CATEGORY_NAMES[rule.category] ?? rule.category.replace(/_/g, ' ')}
                    </span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-amber-800">
                      {rule.priority}
                    </span>
                    {rule.formCode && (
                      <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                        Form: {rule.formCode}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-bold text-navy-900">{rule.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{rule.summary}</p>
                  <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                    Timing: {rule.timingLabel}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-600" />
              <h3 className="text-base font-bold text-navy-900">
                Eligibility &amp; Heads-Up Flags ({active.eligibilityFlags.length})
              </h3>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {active.eligibilityFlags.map((flag) => (
                <div key={flag.id} className="rounded-xl border border-slate-200 p-3.5">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-navy-500" />
                    <span className="text-xs font-bold text-navy-900">{flag.title}</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{flag.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
