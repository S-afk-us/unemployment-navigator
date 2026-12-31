import { Preferences } from '@capacitor/preferences'
import {
  DEFAULT_INTAKE,
  isAnswered,
  type ClaimIntake,
  type PersistedState,
  type StateCode,
} from '../types/claim'
import { isPhoneApp } from './platform'

const STORAGE_KEY = 'claimpath_state_v1'

/** Intake fields that hold one of a fixed set of choices. */
type ChoiceField = {
  [K in keyof ClaimIntake]: ClaimIntake[K] extends string
    ? string extends ClaimIntake[K]
      ? never
      : K
    : never
}[keyof ClaimIntake]

const STATE_CODES: Record<StateCode, true> = {
  PA: true,
  NJ: true,
  NY: true,
  OH: true,
  DE: true,
  MD: true,
  WV: true,
  VA: true,
  OTHER: true,
}

/**
 * Every value we accept for each choice. TypeScript reports an error here if a choice is
 * added to or removed from the types without updating this list.
 */
const CHOICES: { [K in ChoiceField]: Record<ClaimIntake[K], true> } = {
  residenceState: STATE_CODES,
  primaryWorkState: STATE_CODES,
  preferredLanguage: { en: true, es: true, other: true },
  hasValidId: { '': true, yes: true, expired_or_missing: true, unsure: true },
  prefersDirectDeposit: { '': true, direct_deposit: true, debit_card: true, unsure: true },
  workAuthorization: { '': true, citizen: true, work_authorized: true, unsure: true },
  workArrangement: {
    '': true,
    onsite: true,
    remote_same_state: true,
    remote_different_state: true,
    commuted_across_border: true,
  },
  employmentType: {
    '': true,
    w2: true,
    federal: true,
    military: true,
    self_employed_1099: true,
    mixed: true,
    unsure: true,
  },
  baseYearWages: { under_min: true, modest: true, solid: true, unsure: true },
  weeksWorkedInBaseYear: { '': true, under_18: true, '18_plus': true, unsure: true },
  feinStatus: { '': true, yes: true, on_w2: true, no_unsure: true },
  separationReason: {
    '': true,
    layoff: true,
    reduced_hours: true,
    contract_ended: true,
    fired_rule_violation: true,
    fired_absenteeism: true,
    fired_drug_test: true,
    fired_unsatisfactory_performance: true,
    fired_negative_attitude: true,
    fired_equipment_damage: true,
    fired_harassment: true,
    fired_unknown_reason: true,
    fired_not_good_fit: true,
    quit_work_conditions: true,
    quit_personal: true,
    quit_new_job: true,
    unsure: true,
  },
  receivingSeverance: { none: true, under_threshold: true, over_threshold: true, unsure: true },
  severanceFormat: { na: true, lump_sum: true, continued_payroll: true },
  claimStage: {
    '': true,
    not_yet: true,
    reopen_or_additional: true,
    initial_submitted: true,
    got_determination: true,
    appealing: true,
  },
  overpaymentStatus: { none: true, non_fault: true, fault_or_fraud: true, unsure: true },
  needsBackdate: { no: true, yes: true, unsure: true },
}

/** Separation reasons that were renamed after people had already saved them. */
const RENAMED_REASONS: Record<string, string> = {
  fired_performance: 'fired_unsatisfactory_performance',
  fired_misconduct: 'fired_rule_violation',
}

/** Answers the version before claimFiledDate filled in before anyone chose them. */
const OLD_PREFILLED_ANSWERS: Partial<ClaimIntake> = {
  hasValidId: 'yes',
  prefersDirectDeposit: 'direct_deposit',
  workAuthorization: 'citizen',
  workArrangement: 'onsite',
  employmentType: 'w2',
  weeksWorkedInBaseYear: '18_plus',
  feinStatus: 'on_w2',
  separationReason: 'layoff',
  claimStage: 'not_yet',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasKey(object: object, key: unknown): boolean {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(object, key)
}

function isStateCode(value: unknown): value is StateCode {
  return hasKey(STATE_CODES, value)
}

function stringsIn(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
}

function isValidField(field: keyof ClaimIntake, value: unknown): boolean {
  if (field in CHOICES) return hasKey(CHOICES[field as ChoiceField], value)
  if (field === 'otherWorkStates') return Array.isArray(value)
  return typeof value === typeof DEFAULT_INTAKE[field]
}

/** Keeps every saved answer that still makes sense and falls back to the default for the rest. */
function restoreIntake(raw: unknown, wasCompleted: boolean): ClaimIntake {
  const saved = isRecord(raw) ? { ...raw } : {}

  const reason = saved.separationReason
  if (typeof reason === 'string' && hasKey(RENAMED_REASONS, reason)) {
    saved.separationReason = RENAMED_REASONS[reason]
  }

  // A half-finished form from that version may hold answers to questions the person never
  // reached. Ask again rather than trust them.
  if (!wasCompleted && !hasKey(saved, 'claimFiledDate')) {
    for (const [field, prefilled] of Object.entries(OLD_PREFILLED_ANSWERS)) {
      if (saved[field] === prefilled) saved[field] = ''
    }
  }

  const intake: ClaimIntake = { ...DEFAULT_INTAKE }
  for (const field of Object.keys(DEFAULT_INTAKE) as Array<keyof ClaimIntake>) {
    if (isValidField(field, saved[field])) Object.assign(intake, { [field]: saved[field] })
  }
  intake.otherWorkStates = Array.from(
    new Set(stringsIn(intake.otherWorkStates).filter(isStateCode)),
  ).filter((code) => code !== intake.primaryWorkState)
  return intake
}

export function createEmptyState(): PersistedState {
  return {
    intake: { ...DEFAULT_INTAKE },
    completedActionIds: [],
    checkedDocumentIds: [],
    preferredFilingStateOverride: null,
    lastSavedAt: null,
    hasCompletedIntake: false,
    remindersOn: false,
  }
}

/** Turns whatever was in storage into a state the app can safely show. */
export function restorePersistedState(raw: unknown): PersistedState {
  if (!isRecord(raw)) return createEmptyState()
  const wasCompleted = raw.hasCompletedIntake === true
  const intake = restoreIntake(raw.intake, wasCompleted)
  const override = raw.preferredFilingStateOverride
  return {
    intake,
    completedActionIds: stringsIn(raw.completedActionIds),
    checkedDocumentIds: stringsIn(raw.checkedDocumentIds),
    preferredFilingStateOverride: isStateCode(override) ? override : null,
    lastSavedAt: typeof raw.lastSavedAt === 'string' ? raw.lastSavedAt : null,
    hasCompletedIntake: wasCompleted && isAnswered(intake),
    remindersOn: raw.remindersOn === true,
  }
}

/** True once there is anything a reset or an example would wipe out. */
export function hasSavedAnswers(state: PersistedState): boolean {
  return (
    state.hasCompletedIntake ||
    state.completedActionIds.length > 0 ||
    state.checkedDocumentIds.length > 0 ||
    (Object.keys(DEFAULT_INTAKE) as Array<keyof ClaimIntake>).some(
      (field) => JSON.stringify(state.intake[field]) !== JSON.stringify(DEFAULT_INTAKE[field]),
    )
  )
}

/**
 * Where the saved text lives. A phone may clear a web page's storage when it runs low on space, so
 * the apps use the phone's own storage for app settings instead.
 */
const store = isPhoneApp
  ? {
      read: async () => (await Preferences.get({ key: STORAGE_KEY })).value,
      write: (value: string) => Preferences.set({ key: STORAGE_KEY, value }),
      remove: () => Preferences.remove({ key: STORAGE_KEY }),
    }
  : {
      read: async () => window.localStorage.getItem(STORAGE_KEY),
      write: async (value: string) => window.localStorage.setItem(STORAGE_KEY, value),
      remove: async () => window.localStorage.removeItem(STORAGE_KEY),
    }

export async function loadPersistedState(): Promise<PersistedState> {
  try {
    const raw = await store.read()
    return raw ? restorePersistedState(JSON.parse(raw)) : createEmptyState()
  } catch {
    return createEmptyState()
  }
}

export async function savePersistedState(state: PersistedState): Promise<void> {
  try {
    await store.write(JSON.stringify({ ...state, lastSavedAt: new Date().toISOString() }))
  } catch {
    // Ignore quota / privacy mode errors gracefully
  }
}

export async function clearPersistedState(): Promise<void> {
  try {
    await store.remove()
  } catch {
    // Ignore
  }
}
