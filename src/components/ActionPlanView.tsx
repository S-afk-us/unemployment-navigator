import { useState } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Globe2,
  Info,
  Pencil,
  PhoneCall,
  Printer,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { STATE_OPTIONS } from '../rules/states/registry'
import type { ActionPlan, ResolvedAction } from '../rules/schema'
import type { ActionCategory, ClaimIntake, StateCode } from '../types/claim'

interface ActionPlanViewProps {
  plan: ActionPlan
  intake: ClaimIntake
  completedActionIds: string[]
  checkedDocumentIds: string[]
  filingStateOverride: StateCode | null
  onToggleAction: (id: string) => void
  onToggleDocument: (id: string) => void
  onOverrideFilingState: (state: StateCode | null) => void
  onEditIntake: () => void
}

type PlanTab = 'checklist' | 'eligibility' | 'timeline' | 'prep'

const CATEGORY_LABELS: Record<ActionCategory, string> = {
  file_online: 'File Online',
  forms_documents: 'Forms & Docs',
  phone_appointment: 'Phone & Appts',
  certification: 'Certifications',
  follow_up_appeal: 'Appeals & Tax',
}

const PRIORITY_STYLES: Record<ResolvedAction['priority'], { label: string; className: string }> = {
  critical: { label: 'Critical', className: 'bg-rose-50 text-rose-800 ring-rose-200' },
  high: { label: 'High', className: 'bg-amber-50 text-amber-800 ring-amber-200' },
  recommended: { label: 'Recommended', className: 'bg-navy-50 text-navy-700 ring-navy-200' },
  conditional: { label: 'If Needed', className: 'bg-slate-100 text-slate-700 ring-slate-200' },
}

export function ActionPlanView({
  plan,
  intake,
  completedActionIds,
  checkedDocumentIds,
  filingStateOverride,
  onToggleAction,
  onToggleDocument,
  onOverrideFilingState,
  onEditIntake,
}: ActionPlanViewProps) {
  const [activeTab, setActiveTab] = useState<PlanTab>('checklist')
  const [categoryFilter, setCategoryFilter] = useState<ActionCategory | 'all'>('all')
  const [hideDone, setHideDone] = useState(false)
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const first = plan.actions[0]?.id
    return first ? { [first]: true } : {}
  })

  const completedSet = new Set(completedActionIds)
  const checkedDocSet = new Set(checkedDocumentIds)

  const totalActions = plan.actions.length
  const doneActions = plan.actions.filter((a) => completedSet.has(a.id)).length
  const totalDocs = plan.documents.length
  const doneDocs = plan.documents.filter((d) => checkedDocSet.has(d.id)).length
  const totalItems = totalActions + totalDocs
  const doneItems = doneActions + doneDocs
  const pct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0
  const criticalRemaining = plan.actions.filter(
    (a) => a.priority === 'critical' && !completedSet.has(a.id),
  ).length

  const filteredActions = plan.actions.filter((action) => {
    if (categoryFilter !== 'all' && action.category !== categoryFilter) return false
    if (hideDone && completedSet.has(action.id)) return false
    return true
  })

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Print-only title header */}
      <div className="print-only mb-5 hidden border-b-2 border-navy-800 pb-3">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-xl font-bold text-navy-900">
              ClaimPath Unemployment Action Packet
              {intake.firstName ? ` — ${intake.firstName}` : ''}
            </h1>
            <p className="text-xs text-slate-600">
              Filing State: {plan.statePack.name} ({plan.statePack.code}) • Base Year:{' '}
              {plan.baseYear.quarterLabel}
            </p>
          </div>
          <p className="text-[10px] text-slate-500">
            Generated {new Date(plan.generatedAt).toLocaleDateString()} • Independent Guide
          </p>
        </div>
      </div>

      {/* Routing & Base Year Hero Card */}
      <section className="print-break-avoid print-shadow-none overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                  plan.routing.hasFullRulesForRecommended
                    ? 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-600/20'
                    : 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20'
                }`}
              >
                <Globe2 className="h-3.5 w-3.5" />
                {plan.routing.hasFullRulesForRecommended
                  ? `${plan.statePack.name} Full Rules`
                  : `${plan.statePack.name} Routing Mode`}
              </span>
              {plan.routing.isInterstate && (
                <span className="inline-flex rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 ring-1 ring-inset ring-sky-200">
                  {plan.routing.recommendCombinedWageClaim
                    ? 'Combined Wage Claim (Multi-State)'
                    : 'Interstate Claim'}
                </span>
              )}
              {intake.firstName && (
                <span className="text-xs font-medium text-slate-500">
                  Prepared for {intake.firstName}
                </span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy-900 sm:text-[28px]">
              {plan.routing.headline}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{plan.routing.explanation}</p>

            {plan.routing.interstateNotes.length > 0 && (
              <ul className="mt-3 space-y-1.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-sky-950">
                {plan.routing.interstateNotes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
                    <span>{note}</span>
                  </li>
                ))}
                {plan.routing.liableVsAgentNote && (
                  <li className="flex items-start gap-2 border-t border-sky-200/80 pt-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-700" />
                    <span>{plan.routing.liableVsAgentNote}</span>
                  </li>
                )}
              </ul>
            )}

            <div className="no-print mt-4 flex flex-wrap items-center gap-2.5">
              <a
                href={plan.statePack.officialPortalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-navy-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800"
              >
                <span>Open Official {plan.statePack.agencyShortName} Portal</span>
                <ExternalLink className="h-4 w-4" />
              </a>

              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                <span>Print / Save PDF</span>
              </button>

              <button
                type="button"
                onClick={onEditIntake}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit Info</span>
              </button>
            </div>
          </div>

          {/* Right stats box: Progress + Base Year + Override */}
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Your Progress
                  </p>
                  <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-navy-900">
                    {pct}%
                  </p>
                </div>
                <p className="text-right text-xs font-medium text-slate-600 tabular-nums">
                  {doneActions}/{totalActions} steps
                  <br />
                  {doneDocs}/{totalDocs} docs
                </p>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              {criticalRemaining > 0 ? (
                <p className="mt-2 text-xs font-medium text-rose-700">
                  {criticalRemaining} critical {criticalRemaining === 1 ? 'step' : 'steps'} left to complete
                </p>
              ) : (
                <p className="mt-2 text-xs font-medium text-teal-700">
                  All critical steps checked off!
                </p>
              )}
            </div>

            <div className="rounded-xl border border-navy-100 bg-navy-50/60 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-navy-700">
                Estimated Base Year (If Filing Today)
              </p>
              <p className="mt-1 text-sm font-bold text-navy-900 tabular-nums">
                {plan.baseYear.quarterLabel}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                {plan.baseYear.startDateLabel} – {plan.baseYear.endDateLabel}. Skips most recent
                completed quarter ({plan.baseYear.excludedQuarterLabel.split(' ')[0]}{' '}
                {plan.baseYear.excludedQuarterLabel.split(' ')[1]}).
              </p>
            </div>

            {plan.routing.isInterstate && (
              <div className="no-print">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Compare / Override Filing State
                </label>
                <select
                  value={filingStateOverride ?? plan.routing.recommendedState}
                  onChange={(e) => {
                    const val = e.target.value as StateCode
                    onOverrideFilingState(val === intake.primaryWorkState ? null : val)
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-navy-900 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-200"
                >
                  {STATE_OPTIONS.filter(
                    (s) =>
                      plan.routing.allWorkStates.includes(s.code) ||
                      s.code === intake.residenceState ||
                      s.code === 'PA',
                  ).map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name} ({s.code}) {s.fullRules ? '— Full Rules' : '— Routing'}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Sub-Navigation Tabs */}
      <div className="no-print mt-6 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'checklist' as PlanTab, label: 'Action Checklist', count: totalActions, icon: ClipboardCheck },
          { id: 'eligibility' as PlanTab, label: 'Heads-Up & Rules', count: plan.eligibilityFlags.length, icon: ShieldAlert },
          { id: 'timeline' as PlanTab, label: 'Deadlines & Timeline', count: plan.timeline.length, icon: CalendarClock },
          { id: 'prep' as PlanTab, label: 'Docs & Phone Prep Kit', count: totalDocs, icon: PhoneCall },
        ].map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-navy-700 text-white shadow-sm'
                  : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* SECTION 1: ACTION CHECKLIST */}
      <section className={`mt-6 ${activeTab === 'checklist' ? 'block' : 'hidden print:block'}`}>
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                categoryFilter === 'all'
                  ? 'bg-navy-800 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              All ({plan.actions.length})
            </button>
            {(Object.keys(CATEGORY_LABELS) as ActionCategory[]).map((cat) => {
              const count = plan.actions.filter((a) => a.category === cat).length
              if (count === 0) return null
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    categoryFilter === cat
                      ? 'bg-navy-800 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {CATEGORY_LABELS[cat]} ({count})
                </button>
              )
            })}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={hideDone}
              onChange={(e) => setHideDone(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            Hide completed
          </label>
        </div>

        <h2 className="print-only mb-3 hidden text-base font-bold text-navy-900">
          1. Personalized Action Checklist
        </h2>

        <div className="space-y-3">
          {filteredActions.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-teal-600" />
              <p className="mt-2 text-sm font-semibold text-navy-900">
                No matching remaining items in this filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('all')
                  setHideDone(false)
                }}
                className="mt-2 text-xs font-semibold text-navy-700 underline"
              >
                Show all steps
              </button>
            </div>
          ) : (
            filteredActions.map((action) => {
              const done = completedSet.has(action.id)
              const expanded = Boolean(expandedIds[action.id])
              const pri = PRIORITY_STYLES[action.priority]

              return (
                <article
                  key={action.id}
                  className={`print-break-avoid print-shadow-none overflow-hidden rounded-2xl border bg-white shadow-card transition ${
                    done ? 'border-teal-200 bg-teal-50/20' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-3 p-4 sm:p-5">
                    <button
                      type="button"
                      onClick={() => onToggleAction(action.id)}
                      aria-label={done ? 'Mark incomplete' : 'Mark complete'}
                      className="mt-0.5 shrink-0 text-slate-400 transition hover:text-teal-600 focus:outline-none"
                    >
                      {done ? (
                        <CheckCircle2 className="h-6 w-6 text-teal-600" />
                      ) : (
                        <Circle className="h-6 w-6" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ${pri.className}`}
                        >
                          {pri.label}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {CATEGORY_LABELS[action.category]}
                        </span>
                        {action.formCode && (
                          <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[10px] font-semibold text-navy-700">
                            Form {action.formCode}
                          </span>
                        )}
                        <span
                          className={`text-[11px] font-semibold ${
                            action.isUrgentDate ? 'text-rose-700' : 'text-slate-500'
                          }`}
                        >
                          {action.computedDueLabel ?? action.timingLabel}
                        </span>
                      </div>

                      <h3
                        className={`mt-2 text-base font-bold leading-snug ${
                          done ? 'text-slate-500 line-through' : 'text-navy-900'
                        }`}
                      >
                        {action.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600">{action.summary}</p>

                      {/* Inline quick link/phone */}
                      <div className="mt-3 flex flex-wrap items-center gap-2.5">
                        {action.officialLink && (
                          <a
                            href={action.officialLink.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-50 px-3 py-1.5 text-xs font-semibold text-navy-800 transition hover:bg-navy-100"
                          >
                            <span>{action.officialLink.label}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {action.phoneInfo && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 ring-1 ring-inset ring-amber-200">
                            <PhoneCall className="h-3 w-3" />
                            <span>
                              {action.phoneInfo.label}: {action.phoneInfo.number}
                            </span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleExpand(action.id)}
                          className="no-print ml-auto inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-navy-800"
                        >
                          <span>{expanded ? 'Hide details' : 'How to do this'}</span>
                          {expanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>

                      {/* Expanded Details (always shown in print) */}
                      <div
                        className={`mt-4 space-y-3 border-t border-slate-100 pt-3.5 ${
                          expanded ? 'block' : 'hidden print:block'
                        }`}
                      >
                        <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                          <strong className="font-semibold text-navy-900">Why it matters: </strong>
                          {action.whyItMatters}
                        </div>

                        {action.substeps && action.substeps.length > 0 && (
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Step-by-step details
                            </p>
                            <ol className="mt-1.5 space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 list-decimal">
                              {action.substeps.map((sub, i) => (
                                <li key={i}>{sub}</li>
                              ))}
                            </ol>
                          </div>
                        )}

                        {action.phoneScript && action.phoneScript.length > 0 && (
                          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                              Call talking points
                            </p>
                            <ul className="mt-1.5 space-y-1 pl-4 text-xs leading-relaxed text-amber-950 list-disc">
                              {action.phoneScript.map((line, i) => (
                                <li key={i}>{line}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              )
            })
          )}
        </div>
      </section>

      {/* SECTION 2: ELIGIBILITY HEADS-UP */}
      <section className={`mt-6 ${activeTab === 'eligibility' ? 'block' : 'hidden print:block'}`}>
        <h2 className="print-only mb-3 mt-6 hidden text-base font-bold text-navy-900">
          2. Eligibility &amp; Heads-Up Notes ({plan.statePack.agencyShortName})
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          {plan.eligibilityFlags.map((flag) => {
            const styles = {
              positive: {
                wrap: 'border-emerald-200 bg-emerald-50/60',
                badge: 'bg-emerald-100 text-emerald-800',
                icon: CheckCircle2,
                iconColor: 'text-emerald-600',
                label: 'Good Sign',
              },
              caution: {
                wrap: 'border-amber-200 bg-amber-50/70',
                badge: 'bg-amber-100 text-amber-900',
                icon: AlertTriangle,
                iconColor: 'text-amber-600',
                label: 'Heads-Up',
              },
              blocker: {
                wrap: 'border-rose-200 bg-rose-50/70',
                badge: 'bg-rose-100 text-rose-800',
                icon: XCircle,
                iconColor: 'text-rose-600',
                label: 'Important Limit',
              },
              info: {
                wrap: 'border-sky-200 bg-sky-50/60',
                badge: 'bg-sky-100 text-sky-800',
                icon: Info,
                iconColor: 'text-sky-600',
                label: 'Good to Know',
              },
            }[flag.severity]
            const Icon = styles.icon

            return (
              <div
                key={flag.id}
                className={`print-break-avoid rounded-2xl border p-5 ${styles.wrap}`}
              >
                <div className="flex items-start gap-3">
                  <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${styles.iconColor}`} />
                  <div>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${styles.badge}`}
                    >
                      {styles.label}
                    </span>
                    <h3 className="mt-2 text-base font-bold text-slate-900">{flag.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{flag.detail}</p>
                    <p className="mt-2.5 rounded-lg bg-white/80 px-3 py-2 text-xs font-medium text-slate-800 ring-1 ring-inset ring-slate-200/70">
                      <strong className="font-semibold">Tip:</strong> {flag.tip}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Official Disclaimer */}
        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-600 shadow-card">
          <strong className="text-navy-900">Disclaimer:</strong> Final eligibility decisions are
          made exclusively by {plan.statePack.agencyName} based on official employer-reported wage
          records and separation fact-finding. Always verify current thresholds and deadlines inside
          your official state portal.
        </div>
      </section>

      {/* SECTION 3: TIMELINE & DEADLINES */}
      <section className={`mt-6 ${activeTab === 'timeline' ? 'block' : 'hidden print:block'}`}>
        <h2 className="print-only mb-3 mt-6 hidden text-base font-bold text-navy-900">
          3. Key Deadlines &amp; Certification Timeline
        </h2>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-7">
          <p className="text-xs text-slate-600">
            Dates below are calculated from today
            {intake.lastDayWorked ? `, your last day worked (${intake.lastDayWorked})` : ''}
            {intake.determinationDate ? `, and your Determination Date (${intake.determinationDate})` : ''}
            . Weekend deadlines automatically shift to the next business day.
          </p>

          <div className="mt-6 space-y-0">
            {plan.timeline.map((ms, idx) => {
              const dotClass = {
                now: 'bg-navy-700 ring-navy-100',
                upcoming: 'bg-teal-600 ring-teal-100',
                deadline: 'bg-amber-600 ring-amber-100',
                ongoing: 'bg-slate-500 ring-slate-100',
                overdue: 'bg-rose-600 ring-rose-100',
              }[ms.status]
              const pillClass = {
                now: 'bg-navy-50 text-navy-800',
                upcoming: 'bg-teal-50 text-teal-800',
                deadline: 'bg-amber-50 text-amber-900',
                ongoing: 'bg-slate-100 text-slate-700',
                overdue: 'bg-rose-100 text-rose-800',
              }[ms.status]
              const isLast = idx === plan.timeline.length - 1

              return (
                <div key={ms.id} className="print-break-avoid relative flex gap-4 pb-6">
                  {!isLast && (
                    <span
                      className="absolute left-[11px] top-6 h-full w-0.5 bg-slate-200"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`relative mt-1 h-6 w-6 shrink-0 rounded-full ring-4 ${dotClass}`}
                  />
                  <div className="flex-1 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-navy-900">{ms.title}</h3>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold tabular-nums text-navy-800">
                          {ms.dateLabel}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${pillClass}`}
                        >
                          {ms.relativeLabel}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{ms.detail}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* SECTION 4: DOCS & PHONE PREP KIT */}
      <section className={`mt-6 ${activeTab === 'prep' ? 'block' : 'hidden print:block'}`}>
        <h2 className="print-only mb-3 mt-6 hidden text-base font-bold text-navy-900">
          4. Document Checklist &amp; Phone Call Prep Kit
        </h2>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Document checklist */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card lg:col-span-6">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-navy-700" />
                <h3 className="text-base font-bold text-navy-900">Documents to Gather</h3>
              </div>
              <span className="text-xs font-semibold tabular-nums text-teal-700">
                {doneDocs}/{totalDocs} ready
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {plan.documents.map((doc) => {
                const checked = checkedDocSet.has(doc.id)
                const badgeClass =
                  doc.requirement === 'essential'
                    ? 'bg-rose-50 text-rose-700'
                    : doc.requirement === 'if_applicable'
                      ? 'bg-amber-50 text-amber-800'
                      : 'bg-slate-100 text-slate-600'

                return (
                  <label
                    key={doc.id}
                    className={`print-break-avoid flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                      checked
                        ? 'border-teal-200 bg-teal-50/40'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleDocument(doc.id)}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            checked ? 'text-slate-500 line-through' : 'text-navy-900'
                          }`}
                        >
                          {doc.label}
                        </span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${badgeClass}`}
                        >
                          {doc.requirement.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">{doc.whyNeeded}</p>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        Where to find: {doc.whereToFind}
                      </p>
                    </div>
                  </label>
                )
              })}
            </div>
          </div>

          {/* Phone Prep Kit */}
          <div className="space-y-4 lg:col-span-6">
            <div className="print-break-avoid rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <PhoneCall className="h-5 w-5 text-amber-600" />
                <h3 className="text-base font-bold text-navy-900">Phone Call Prep Card</h3>
              </div>

              <div className="mt-4 rounded-xl bg-navy-50/70 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-navy-700">
                  {plan.phoneKit.agencyName}
                </p>
                <p className="mt-1 text-lg font-extrabold tabular-nums text-navy-900">
                  {plan.phoneKit.primaryNumber}
                </p>
                <p className="text-xs text-slate-600">{plan.phoneKit.hours}</p>

                {plan.phoneKit.automatedOption && (
                  <p className="mt-2 border-t border-navy-200/70 pt-2 text-xs text-navy-900">
                    <strong>{plan.phoneKit.automatedOption.label}:</strong>{' '}
                    <span className="tabular-nums">{plan.phoneKit.automatedOption.number}</span>
                  </p>
                )}
                {plan.phoneKit.virtualAssistant && (
                  <p className="mt-1 text-xs text-navy-900">
                    <strong>Automated Virtual Assistant:</strong>{' '}
                    <span className="tabular-nums">{plan.phoneKit.virtualAssistant}</span>
                  </p>
                )}
              </div>

              <div className="mt-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Your Quick Reference Summary
                </p>
                <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {plan.phoneKit.summaryLines.map((line) => (
                    <div
                      key={line.label}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2"
                    >
                      <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        {line.label}
                      </dt>
                      <dd className="text-xs font-semibold text-navy-900">{line.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="mt-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Suggested Opening Script
                </p>
                <ul className="mt-2 space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 list-disc">
                  {plan.phoneKit.scriptPoints.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>

              <div className="mt-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Questions to Ask Before Hanging Up
                </p>
                <ol className="mt-2 space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 list-decimal">
                  {plan.phoneKit.questionsToAsk.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Writable Call Log (super useful when printed!) */}
            <div className="print-break-avoid rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Personal Call Log (Print &amp; Fill In)
              </p>
              <p className="mt-1 text-[11px] text-slate-500">{plan.phoneKit.recordKeepReminder}</p>
              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="border-b border-r border-slate-200 px-2.5 py-2 font-semibold">
                        Date / Time
                      </th>
                      <th className="border-b border-r border-slate-200 px-2.5 py-2 font-semibold">
                        Rep Name / ID
                      </th>
                      <th className="border-b border-slate-200 px-2.5 py-2 font-semibold">
                        Ticket # / Outcome
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[1, 2, 3].map((row) => (
                      <tr key={row} className="h-9">
                        <td className="border-b border-r border-slate-200 px-2.5 py-2">&nbsp;</td>
                        <td className="border-b border-r border-slate-200 px-2.5 py-2">&nbsp;</td>
                        <td className="border-b border-slate-200 px-2.5 py-2">&nbsp;</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
