import { Compass, FileCheck2, BookOpen, ShieldCheck, ClipboardList, RotateCcw } from 'lucide-react'
import { SAVED_PLACE } from '../utils/platform'

export type AppView = 'welcome' | 'intake' | 'plan' | 'rules'

interface HeaderProps {
  activeView: AppView
  hasCompletedIntake: boolean
  hasSavedData: boolean
  progressPercent: number
  onNavigate: (view: AppView) => void
  onResetAll: () => void
}

export function Header({
  activeView,
  hasCompletedIntake,
  hasSavedData,
  progressPercent,
  onNavigate,
  onResetAll,
}: HeaderProps) {
  // Phones only have room for the short label.
  const navItems: Array<{
    id: AppView
    label: string
    shortLabel: string
    icon: typeof Compass
    disabled?: boolean
  }> = [
    { id: 'welcome', label: 'Start', shortLabel: 'Start', icon: Compass },
    { id: 'intake', label: 'Your info', shortLabel: 'Info', icon: ClipboardList },
    {
      id: 'plan',
      label: 'Your plan',
      shortLabel: 'Plan',
      icon: FileCheck2,
      disabled: !hasCompletedIntake,
    },
    { id: 'rules', label: 'State rules', shortLabel: 'Rules', icon: BookOpen },
  ]

  return (
    <header className="no-print safe-x safe-top sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('welcome')}
          className="flex min-h-11 min-w-11 items-center gap-2 rounded-lg text-left"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-700 text-white shadow-sm">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="sr-only min-[350px]:not-sr-only">
            <p className="text-base font-bold tracking-tight text-navy-900">ClaimPath</p>
            <p className="hidden text-xs font-medium leading-tight text-slate-500 lg:block">
              Unemployment Filing Guide
            </p>
          </div>
        </button>

        <nav
          aria-label="Main"
          className="flex items-center gap-1 sm:rounded-xl sm:bg-slate-100 sm:p-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = activeView === item.id
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                title={item.disabled ? 'Answer the questions first' : undefined}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
                className={`min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition ${
                  // On phones the logo already leads to the start screen.
                  item.id === 'welcome' ? 'hidden sm:flex' : 'flex'
                } ${
                  isActive
                    ? 'bg-navy-100 text-navy-900 sm:bg-white sm:shadow-sm'
                    : item.disabled
                      ? 'cursor-not-allowed text-slate-400'
                      : 'text-slate-600 hover:bg-white/60 hover:text-navy-800'
                }`}
              >
                <Icon className="hidden h-4 w-4 lg:block" aria-hidden="true" />
                <span className="sm:hidden">{item.shortLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
                {item.id === 'plan' && hasCompletedIntake && (
                  <span className="hidden rounded-full bg-teal-50 px-1.5 py-0.5 text-xs font-bold text-teal-700 tabular-nums sm:inline">
                    {progressPercent}%
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="hidden items-center gap-2 sm:flex">
          <div
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800 lg:flex"
            title={`Your answers are saved only ${SAVED_PLACE}. They are never uploaded.`}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
            <span>Stays on your device</span>
          </div>
          {hasSavedData && (
            <button
              type="button"
              onClick={onResetAll}
              className="flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-700"
              title="Clear all saved answers and progress"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
