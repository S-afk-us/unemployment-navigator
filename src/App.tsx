import { useEffect, useMemo, useRef, useState } from 'react'
import { ActionPlanView } from './components/ActionPlanView'
import { ConfirmDialog, type Confirmation } from './components/ConfirmDialog'
import { Header, type AppView } from './components/Header'
import { IntakeWizard } from './components/IntakeWizard'
import { RemindersPanel } from './components/RemindersPanel'
import { RulesExplorerView } from './components/RulesExplorerView'
import { WelcomeView } from './components/WelcomeView'
import { evaluateClaimPlan, normalizeIntakeForFilingState } from './rules/engine'
import { getReminders } from './rules/reminders'
import { isAnswered, type ClaimIntake, type PersistedState, type StateCode } from './types/claim'
import {
  cameFrom,
  FIELD_STEP,
  isSameScreen,
  readHistoryEntry,
  toHistoryEntry,
  type IntakeTarget,
  type Screen,
} from './utils/screens'
import { deletePlanPdf } from './utils/planPdf'
import { isPhoneApp, SAVED_PLACE } from './utils/platform'
import {
  clearPersistedState,
  createEmptyState,
  hasSavedAnswers,
  savePersistedState,
} from './utils/storage'
import { useReminders } from './utils/useReminders'
import { useToday } from './utils/useToday'

const SCREEN_TITLES: Record<AppView, string> = {
  welcome: 'ClaimPath — Unemployment Filing Guide',
  intake: 'Your answers — ClaimPath',
  plan: 'Your plan — ClaimPath',
  rules: 'State rules — ClaimPath',
}

/** Scrolls to a question on the form and puts the keyboard there. */
function focusQuestion(field: IntakeTarget) {
  const input = document.getElementById(`field-${field}`)
  const label =
    document.getElementById(`field-${field}-label`) ??
    document.querySelector<HTMLElement>(`label[for="field-${field}"]`)
  label?.scrollIntoView({ block: 'start' })
  ;(input ?? label)?.focus({ preventScroll: true })
}

export function App({ saved }: { saved: PersistedState }) {
  const [persisted, setPersisted] = useState<PersistedState>(saved)
  // After a refresh, the browser still knows which screen this was.
  const [screen, setScreen] = useState<Screen>(
    () =>
      readHistoryEntry(window.history.state, persisted.hasCompletedIntake) ?? {
        view: persisted.hasCompletedIntake ? 'plan' : 'welcome',
        step: 0,
      },
  )
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [resetCounter, setResetCounter] = useState(0)
  const activeView = screen.view

  // Give the screen we open on its own history entry too, so Back can return to it.
  const firstScreen = useRef(screen)
  useEffect(() => {
    // Every screen starts at its title, so stop the browser from scrolling after Back.
    window.history.scrollRestoration = 'manual'
    if (!readHistoryEntry(window.history.state, true)) {
      window.history.replaceState(toHistoryEntry(firstScreen.current), '')
    }
  }, [])

  // The browser's Back and Forward buttons
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const next = readHistoryEntry(event.state, persisted.hasCompletedIntake)
      if (!next) return
      setConfirmation(null)
      setScreen(next)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [persisted.hasCompletedIntake])

  // Move focus to the new screen's title, so keyboard and screen reader users start at the top.
  const mainRef = useRef<HTMLElement>(null)
  const shownScreen = useRef(screen)
  useEffect(() => {
    document.title = SCREEN_TITLES[screen.view]
    if (shownScreen.current === screen) return
    shownScreen.current = screen
    if (screen.target) return focusQuestion(screen.target)
    window.scrollTo({ top: 0, behavior: 'instant' })
    mainRef.current?.querySelector<HTMLElement>('h1[tabindex]')?.focus({ preventScroll: true })
  }, [screen])

  // Only touch the saved copy after a change. If it couldn't be read when the app opened, it may
  // still be fine, and clearing it here would lose the person's answers.
  const lastStored = useRef(persisted)
  useEffect(() => {
    if (lastStored.current === persisted) return
    lastStored.current = persisted
    if (hasSavedAnswers(persisted)) void savePersistedState(persisted)
    else void clearPersistedState()
  }, [persisted])

  const today = useToday()
  const plan = useMemo(
    () =>
      isAnswered(persisted.intake)
        ? evaluateClaimPlan(persisted.intake, persisted.preferredFilingStateOverride, today)
        : null,
    [persisted.intake, persisted.preferredFilingStateOverride, today],
  )

  const hasSavedData = hasSavedAnswers(persisted)

  const progressPercent = useMemo(() => {
    if (!plan) return 0
    const done = plan.actions.filter((a) => persisted.completedActionIds.includes(a.id)).length
    return Math.round((done / Math.max(plan.actions.length, 1)) * 100)
  }, [plan, persisted.completedActionIds])

  /** Changes screens, and adds the new one to the browser's history so Back works. */
  const showScreen = (next: Screen, { replace = false } = {}) => {
    if (replace) {
      window.history.replaceState(toHistoryEntry(next), '')
    } else if (!isSameScreen(next, screen)) {
      window.history.pushState(toHistoryEntry(next, screen), '')
    }
    setScreen({ ...next })
  }

  const showView = (view: AppView) => showScreen({ view, step: 0 })

  const reminders = useMemo(
    () => (plan ? getReminders(plan, persisted.completedActionIds) : []),
    [plan, persisted.completedActionIds],
  )
  const { problem, askPermission } = useReminders(persisted.remindersOn, reminders, () => {
    if (!persisted.hasCompletedIntake) return
    setConfirmation(null)
    showView('plan')
  })
  const setRemindersOn = (remindersOn: boolean) =>
    setPersisted((prev) => ({ ...prev, remindersOn }))

  /** Opens the form, at one question if we know which one is needed. */
  const openIntake = (target?: IntakeTarget) =>
    showScreen({ view: 'intake', step: target ? FIELD_STEP[target] : 0, target })

  /** Returns to an earlier screen. Uses the browser's own history if that screen is one step back. */
  const returnTo = (previous: Screen, options?: { replace: boolean }) => {
    if (cameFrom(window.history.state, previous)) window.history.back()
    else showScreen(previous, options)
  }

  const handleIntakeBack = () =>
    returnTo(
      screen.step > 0
        ? { view: 'intake', step: screen.step - 1 }
        : { view: persisted.hasCompletedIntake ? 'plan' : 'welcome', step: 0 },
    )

  const handleUpdateIntake = (nextIntake: ClaimIntake) => {
    const normalizedIntake = normalizeIntakeForFilingState(nextIntake)

    setPersisted((prev) => ({
      ...prev,
      intake: normalizedIntake,
      // Clear manual filing override if an answer that decides the filing state changed
      preferredFilingStateOverride:
        normalizedIntake.primaryWorkState !== prev.intake.primaryWorkState ||
        normalizedIntake.residenceState !== prev.intake.residenceState ||
        normalizedIntake.workArrangement !== prev.intake.workArrangement
          ? null
          : prev.preferredFilingStateOverride,
    }))
  }

  const handleCompleteIntake = () => {
    setPersisted((prev) => ({ ...prev, hasCompletedIntake: true }))
    showView('plan')
  }

  const handleLoadSample = (sample: ClaimIntake) => {
    const openSample = () => {
      setResetCounter((c) => c + 1)
      setPersisted({
        intake: sample,
        completedActionIds: [],
        checkedDocumentIds: [],
        preferredFilingStateOverride: null,
        lastSavedAt: new Date().toISOString(),
        hasCompletedIntake: true,
        remindersOn: false,
      })
      showView('plan')
    }
    if (!hasSavedData) return openSample()
    setConfirmation({
      title: 'Replace your answers with this example?',
      body: `This clears the answers and checked-off steps saved ${SAVED_PLACE}. You can’t undo it.`,
      confirmLabel: 'Open the example',
      onConfirm: openSample,
    })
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

  const handleClearAll = (nextView: 'welcome' | 'intake') => {
    setConfirmation({
      title: 'Clear your answers and start over?',
      body: `This clears the answers and checked-off steps saved ${SAVED_PLACE}. You can’t undo it.`,
      confirmLabel: 'Clear everything',
      onConfirm: () => {
        void clearPersistedState()
        void deletePlanPdf()
        setResetCounter((c) => c + 1)
        setPersisted(createEmptyState())
        if (nextView === 'intake') return openIntake()
        // The screen being left just lost its answers, so Back shouldn't return to it.
        returnTo({ view: 'welcome', step: 0 }, { replace: true })
      },
    })
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FA]">
      <a
        href="#main"
        onClick={(e) => {
          // Following the link would add a history entry, and Back would seem to do nothing.
          e.preventDefault()
          mainRef.current?.focus()
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-[calc(env(safe-area-inset-top)+0.75rem)] focus:z-40 focus:rounded-lg focus:bg-navy-700 focus:px-4 focus:py-2.5 focus:text-base focus:font-semibold focus:text-white"
      >
        Skip to the main content
      </a>
      <Header
        activeView={activeView}
        hasCompletedIntake={persisted.hasCompletedIntake}
        progressPercent={progressPercent}
        onNavigate={(view) =>
          // Choosing the screen you're already on only goes back to its top.
          view === screen.view ? showScreen({ view, step: screen.step }) : showView(view)
        }
        hasSavedData={hasSavedData}
        onResetAll={() => handleClearAll('welcome')}
      />

      <main id="main" ref={mainRef} tabIndex={-1} className="safe-x flex-1 focus:outline-none">
        {activeView === 'welcome' && (
          <WelcomeView
            hasSavedPlan={persisted.hasCompletedIntake}
            hasSavedData={hasSavedData}
            onOpenIntake={() => openIntake()}
            onStartOver={() => handleClearAll('intake')}
            onResumePlan={() => showView('plan')}
            onLoadSample={handleLoadSample}
            onOpenRules={() => showView('rules')}
          />
        )}

        {activeView === 'intake' && (
          <IntakeWizard
            key={resetCounter}
            intake={persisted.intake}
            step={screen.step}
            onChange={handleUpdateIntake}
            onGoToStep={(step) => showScreen({ view: 'intake', step })}
            onGoToField={openIntake}
            onBack={handleIntakeBack}
            onComplete={handleCompleteIntake}
          />
        )}

        {activeView === 'plan' && plan && (
          <ActionPlanView
            plan={plan}
            today={today}
            intake={persisted.intake}
            completedActionIds={persisted.completedActionIds}
            checkedDocumentIds={persisted.checkedDocumentIds}
            onToggleAction={handleToggleAction}
            onToggleDocument={handleToggleDocument}
            onOverrideFilingState={handleOverrideFilingState}
            onEditIntake={openIntake}
            onResetAll={() => handleClearAll('welcome')}
            remindersPanel={
              isPhoneApp && (
                <RemindersPanel
                  plan={plan}
                  reminders={reminders}
                  isOn={persisted.remindersOn}
                  problem={problem}
                  onTurnOn={async () => {
                    if (await askPermission()) setRemindersOn(true)
                  }}
                  onTurnOff={() => setRemindersOn(false)}
                />
              )
            }
          />
        )}

        {activeView === 'rules' && <RulesExplorerView today={today} />}
      </main>

      <footer className="no-print safe-x safe-bottom mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            <strong className="font-semibold text-navy-900">ClaimPath</strong> — Independent
            unemployment filing guide. Not affiliated with PA L&amp;I or any government agency.
          </p>
          <div className="flex items-center justify-between gap-4">
            <p>Your answers stay {SAVED_PLACE}.</p>
            {hasSavedData && (
              <button
                type="button"
                onClick={() => handleClearAll('welcome')}
                className="min-h-11 shrink-0 text-sm font-semibold text-navy-700 underline underline-offset-4 sm:hidden"
              >
                Reset saved answers
              </button>
            )}
          </div>
        </div>
      </footer>

      {confirmation && <ConfirmDialog {...confirmation} onClose={() => setConfirmation(null)} />}
    </div>
  )
}

export default App
