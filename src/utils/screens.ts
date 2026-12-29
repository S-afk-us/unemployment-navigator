import type { AppView } from '../components/Header'
import type { DateField } from '../rules/dateChecks'
import type { SkippableField } from '../types/claim'

/** The form step each question is on, for questions we can send someone straight to. */
export const FIELD_STEP = {
  hasValidId: 0,
  prefersDirectDeposit: 0,
  workAuthorization: 0,
  employmentType: 1,
  weeksWorkedInBaseYear: 1,
  workArrangement: 1,
  startDate: 2,
  lastDayWorked: 2,
  feinStatus: 2,
  separationReason: 3,
  claimStage: 3,
  claimFiledDate: 3,
  determinationDate: 3,
  backdateTargetDate: 3,
} satisfies Record<SkippableField | DateField | 'separationReason' | 'claimStage', number>

export type IntakeTarget = keyof typeof FIELD_STEP

export interface Screen {
  view: AppView
  /** The step of the form, counted from 0. Always 0 on other screens. */
  step: number
  /** The question to jump to when the form opens. */
  target?: IntakeTarget
}

/**
 * What we keep in the browser's history for each screen, so its Back button can return there.
 * Answers are never put here.
 */
interface HistoryEntry {
  view: AppView
  step: number
  /** The screen before this one. */
  from?: { view: AppView; step: number }
}

const VIEWS: Record<AppView, true> = { welcome: true, intake: true, plan: true, rules: true }
const FORM_STEPS: number[] = Object.values(FIELD_STEP)

function parseScreen(value: unknown): Screen | null {
  if (typeof value !== 'object' || value === null) return null
  const { view, step } = value as Partial<Record<string, unknown>>
  if (typeof view !== 'string' || !Object.prototype.hasOwnProperty.call(VIEWS, view)) return null
  if (view !== 'intake') return { view: view as AppView, step: 0 }
  return typeof step === 'number' && FORM_STEPS.includes(step) ? { view, step } : null
}

export function isSameScreen(a: Screen, b: Screen): boolean {
  return a.view === b.view && a.step === b.step
}

export function toHistoryEntry(screen: Screen, from?: Screen): HistoryEntry {
  const entry: HistoryEntry = { view: screen.view, step: screen.step }
  if (from) entry.from = { view: from.view, step: from.step }
  return entry
}

/**
 * The screen saved in a history entry, or null if the entry isn't one of ours. Clearing the answers
 * also removes the plan, so an old entry for the plan leads to the start screen instead.
 */
export function readHistoryEntry(state: unknown, hasPlan: boolean): Screen | null {
  const screen = parseScreen(state)
  return screen?.view === 'plan' && !hasPlan ? { view: 'welcome', step: 0 } : screen
}

/** Whether going back one entry in the browser's history leads to this screen. */
export function cameFrom(state: unknown, screen: Screen): boolean {
  if (!parseScreen(state)) return false
  const from = parseScreen((state as HistoryEntry).from)
  return from !== null && isSameScreen(from, screen)
}
