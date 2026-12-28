import { DEFAULT_INTAKE, type PersistedState } from '../types/claim'

const STORAGE_KEY = 'claimpath_state_v1'

export function createEmptyState(): PersistedState {
  return {
    intake: { ...DEFAULT_INTAKE },
    completedActionIds: [],
    checkedDocumentIds: [],
    preferredFilingStateOverride: null,
    lastSavedAt: null,
    hasCompletedIntake: false,
  }
}

export function loadPersistedState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createEmptyState()
    const parsed = JSON.parse(raw) as Partial<PersistedState>
    const mergedIntake = { ...DEFAULT_INTAKE, ...(parsed.intake ?? {}) }
    const legacyReason = mergedIntake.separationReason as string
    if (legacyReason === 'fired_performance') {
      mergedIntake.separationReason = 'fired_unsatisfactory_performance'
    } else if (legacyReason === 'fired_misconduct') {
      mergedIntake.separationReason = 'fired_rule_violation'
    }
    return {
      intake: mergedIntake,
      completedActionIds: Array.isArray(parsed.completedActionIds)
        ? parsed.completedActionIds
        : [],
      checkedDocumentIds: Array.isArray(parsed.checkedDocumentIds)
        ? parsed.checkedDocumentIds
        : [],
      preferredFilingStateOverride: parsed.preferredFilingStateOverride ?? null,
      lastSavedAt: parsed.lastSavedAt ?? null,
      hasCompletedIntake: Boolean(parsed.hasCompletedIntake),
    }
  } catch {
    return createEmptyState()
  }
}

export function savePersistedState(state: PersistedState): PersistedState {
  const stamped: PersistedState = {
    ...state,
    lastSavedAt: new Date().toISOString(),
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped))
  } catch {
    // Ignore quota / privacy mode errors gracefully
  }
  return stamped
}

export function clearPersistedState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore
  }
}
