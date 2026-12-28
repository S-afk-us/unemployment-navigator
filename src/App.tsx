import { useEffect, useMemo, useState } from 'react'
import { ActionPlanView } from './components/ActionPlanView'
import { Header, type AppView } from './components/Header'
import { IntakeWizard } from './components/IntakeWizard'
import { RulesExplorerView } from './components/RulesExplorerView'
import { WelcomeView } from './components/WelcomeView'
import { evaluateClaimPlan } from './rules/engine'
import type { ClaimIntake, PersistedState, StateCode } from './types/claim'
import {
  clearPersistedState,
  createEmptyState,
  loadPersistedState,
  savePersistedState,
} from './utils/storage'

export function App() {
  const [persisted, setPersisted] = useState<PersistedState>(() => loadPersistedState())
  const [activeView, setActiveView] = useState<AppView>(() =>
    loadPersistedState().hasCompletedIntake ? 'plan' : 'welcome',
  )

  useEffect(() => {
    savePersistedState(persisted)
  }, [persisted])

  const plan = useMemo(
    () => evaluateClaimPlan(persisted.intake, persisted.preferredFilingStateOverride),
    [persisted.intake, persisted.preferredFilingStateOverride],
  )

  const progressPercent = useMemo(() => {
    const total = plan.actions.length + plan.documents.length
    if (total === 0) return 0
    const completedSet = new Set(persisted.completedActionIds)
    const docSet = new Set(persisted.checkedDocumentIds)
    const done =
      plan.actions.filter((a) => completedSet.has(a.id)).length +
      plan.documents.filter((d) => docSet.has(d.id)).length
    return Math.round((done / total) * 100)
  }, [plan, persisted.completedActionIds, persisted.checkedDocumentIds])

  const handleUpdateIntake = (nextIntake: ClaimIntake) => {
    setPersisted((prev) => ({
      ...prev,
      intake: nextIntake,
      // Clear manual filing override if primary work state changed
      preferredFilingStateOverride:
        nextIntake.primaryWorkState !== prev.intake.primaryWorkState
          ? null
          : prev.preferredFilingStateOverride,
    }))
  }

  const handleCompleteIntake = () => {
    setPersisted((prev) => ({ ...prev, hasCompletedIntake: true }))
    setActiveView('plan')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleLoadSample = (sample: ClaimIntake) => {
    setPersisted({
      intake: sample,
      completedActionIds: [],
      checkedDocumentIds: [],
      preferredFilingStateOverride: null,
      lastSavedAt: new Date().toISOString(),
      hasCompletedIntake: true,
    })
    setActiveView('plan')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleToggleAction = (id: string) => {
    setPersisted((prev) => {
      const exists = prev.completedActionIds.includes(id)
      return {
        ...prev,
        completedActionIds: exists
          ? prev.completedActionIds.filter((item) => item !== id)
          : [...prev.completedActionIds, id],
      }
    })
  }

  const handleToggleDocument = (id: string) => {
    setPersisted((prev) => {
      const exists = prev.checkedDocumentIds.includes(id)
      return {
        ...prev,
        checkedDocumentIds: exists
          ? prev.checkedDocumentIds.filter((item) => item !== id)
          : [...prev.checkedDocumentIds, id],
      }
    })
  }

  const handleOverrideFilingState = (state: StateCode | null) => {
    setPersisted((prev) => ({ ...prev, preferredFilingStateOverride: state }))
  }

  const handleResetAll = () => {
    const confirmed = window.confirm(
      'Clear all saved answers and checklist progress from this browser?',
    )
    if (!confirmed) return
    clearPersistedState()
    setPersisted(createEmptyState())
    setActiveView('welcome')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FA]">
      <Header
        activeView={activeView}
        hasCompletedIntake={persisted.hasCompletedIntake}
        progressPercent={progressPercent}
        onNavigate={(view) => {
          setActiveView(view)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
        onResetAll={handleResetAll}
      />

      <main className="flex-1">
        {activeView === 'welcome' && (
          <WelcomeView
            hasSavedProgress={persisted.hasCompletedIntake}
            onStartFresh={() => {
              setActiveView('intake')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            onResumePlan={() => setActiveView('plan')}
            onLoadSample={handleLoadSample}
            onOpenRules={() => setActiveView('rules')}
          />
        )}

        {activeView === 'intake' && (
          <IntakeWizard
            intake={persisted.intake}
            onChange={handleUpdateIntake}
            onComplete={handleCompleteIntake}
            onCancel={() => setActiveView(persisted.hasCompletedIntake ? 'plan' : 'welcome')}
          />
        )}

        {activeView === 'plan' && (
          <ActionPlanView
            plan={plan}
            intake={persisted.intake}
            completedActionIds={persisted.completedActionIds}
            checkedDocumentIds={persisted.checkedDocumentIds}
            filingStateOverride={persisted.preferredFilingStateOverride}
            onToggleAction={handleToggleAction}
            onToggleDocument={handleToggleDocument}
            onOverrideFilingState={handleOverrideFilingState}
            onEditIntake={() => {
              setActiveView('intake')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
        )}

        {activeView === 'rules' && <RulesExplorerView />}
      </main>

      <footer className="no-print mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            <strong className="font-semibold text-navy-900">ClaimPath</strong> — Independent
            unemployment filing guide. Not affiliated with PA L&amp;I or any government agency.
          </p>
          <p>All data stays strictly in your browser’s local storage.</p>
        </div>
      </footer>
    </div>
  )
}

export default App
