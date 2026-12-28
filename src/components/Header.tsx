import { Compass, FileCheck2, BookOpen, ShieldCheck, ClipboardList, RotateCcw } from 'lucide-react'

export type AppView = 'welcome' | 'intake' | 'plan' | 'rules'

interface HeaderProps {
  activeView: AppView
  hasCompletedIntake: boolean
  progressPercent: number
  onNavigate: (view: AppView) => void
  onResetAll: () => void
}

export function Header({
  activeView,
  hasCompletedIntake,
  progressPercent,
  onNavigate,
  onResetAll,
}: HeaderProps) {
  const navItems: Array<{ id: AppView; label: string; icon: typeof Compass; disabled?: boolean }> = [
    { id: 'welcome', label: 'Start', icon: Compass },
    { id: 'intake', label: 'Your Info', icon: ClipboardList },
    { id: 'plan', label: 'Action Plan', icon: FileCheck2, disabled: !hasCompletedIntake },
    { id: 'rules', label: 'State Rules', icon: BookOpen },
  ]

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('welcome')}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 rounded-lg"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-700 text-white shadow-sm">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-navy-900">ClaimPath</span>
              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal-700 ring-1 ring-inset ring-teal-600/20">
                PA v1
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-500 leading-tight">
              Unemployment Filing Guide
            </p>
          </div>
        </button>

        <nav className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = activeView === item.id
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => onNavigate(item.id)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 sm:text-[13px] ${
                  isActive
                    ? 'bg-white text-navy-800 shadow-sm'
                    : item.disabled
                      ? 'cursor-not-allowed text-slate-400'
                      : 'text-slate-600 hover:bg-white/60 hover:text-navy-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.id === 'plan' && hasCompletedIntake && (
                  <span className="hidden rounded-full bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700 tabular-nums sm:inline">
                    {progressPercent}%
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <div
            className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-800"
            title="All answers stay in your browser's local storage. Nothing is uploaded to a server."
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>Stays on your device</span>
          </div>
          {hasCompletedIntake && (
            <button
              type="button"
              onClick={onResetAll}
              className="flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              title="Clear all saved answers and progress"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
