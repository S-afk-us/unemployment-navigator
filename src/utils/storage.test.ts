import { describe, expect, it } from 'vitest'
import { evaluateClaimPlan } from '../rules/engine'
import { DEFAULT_INTAKE, isAnswered, type ClaimIntake, type PersistedState } from '../types/claim'
import { createEmptyState, hasSavedAnswers, restorePersistedState } from './storage'

const SAVED: PersistedState = {
  intake: {
    ...DEFAULT_INTAKE,
    firstName: 'Riley',
    otherWorkStates: ['NJ'],
    companyName: 'Acme',
    separationReason: 'quit_personal',
    claimStage: 'initial_submitted',
    claimFiledDate: '2026-12-01',
  },
  completedActionIds: ['pa-register-careerlink'],
  checkedDocumentIds: ['doc-gov-id'],
  preferredFilingStateOverride: 'NJ',
  lastSavedAt: '2026-12-29T10:00:00.000Z',
  hasCompletedIntake: true,
  remindersOn: true,
}

/** What the app would read back after saving, with some intake fields changed. */
const reload = (intake: Record<string, unknown> = {}, state: Record<string, unknown> = {}) =>
  restorePersistedState(
    JSON.parse(JSON.stringify({ ...SAVED, ...state, intake: { ...SAVED.intake, ...intake } })),
  )

/** The same, as saved by the version that came before claimFiledDate. */
const reloadOld = (intake: Record<string, unknown>, hasCompletedIntake: boolean) => {
  const { claimFiledDate: _new, ...oldIntake } = SAVED.intake
  return restorePersistedState({
    ...SAVED,
    hasCompletedIntake,
    intake: { ...oldIntake, ...intake },
  })
}

describe('loading saved answers', () => {
  it('brings back valid answers exactly as saved', () => {
    expect(reload()).toEqual(SAVED)
  })

  it.each([null, undefined, 'text', 5, [], {}, { intake: null }, { intake: [] }])(
    'starts empty when the whole save is unusable (%s)',
    (raw) => {
      expect(restorePersistedState(raw)).toEqual(createEmptyState())
    },
  )

  it('repairs one bad field and keeps the rest', () => {
    const { intake, hasCompletedIntake } = reload({ companyName: null, otherWorkStates: null })
    expect(intake).toEqual({ ...SAVED.intake, companyName: '', otherWorkStates: [] })
    expect(hasCompletedIntake).toBe(true)
  })

  it('drops unknown, repeated, and primary states from the other-states list', () => {
    const { intake } = reload({ otherWorkStates: ['NJ', 'NJ', 'PA', 'ZZ', null, 7] })
    expect(intake.otherWorkStates).toEqual(['NJ'])
  })

  it('asks again instead of guessing when a key answer is unreadable', () => {
    const { intake, hasCompletedIntake } = reload({ separationReason: 'constructor' })
    expect(intake.separationReason).toBe('')
    expect(intake.companyName).toBe('Acme')
    expect(hasCompletedIntake).toBe(false)
  })

  it('always gives the rules something they can build a plan from', () => {
    const junk = [null, 0, true, 'bogus', '9999-99-99', {}, [], [null]]
    for (const field of Object.keys(DEFAULT_INTAKE) as Array<keyof ClaimIntake>) {
      for (const value of junk) {
        const { intake, hasCompletedIntake } = reload({ [field]: value })
        if (isAnswered(intake)) {
          expect(JSON.stringify(evaluateClaimPlan(intake))).not.toMatch(/undefined|NaN|Invalid/)
        } else {
          expect(hasCompletedIntake).toBe(false)
        }
      }
    }
  })
})

describe('answers saved by the earlier version', () => {
  it('keeps a finished plan', () => {
    const state = reloadOld({ separationReason: 'layoff', claimStage: 'not_yet' }, true)
    expect(state.hasCompletedIntake).toBe(true)
    expect(state.intake.separationReason).toBe('layoff')
    expect(state.intake.claimFiledDate).toBe('')
  })

  // What that version saved before anyone had chosen anything.
  const prefilled = {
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

  it('re-asks questions a half-finished form had filled in by itself', () => {
    const { intake } = reloadOld(prefilled, false)
    for (const field of Object.keys(prefilled) as Array<keyof ClaimIntake>) {
      expect(intake[field], field).toBe('')
    }
    expect(intake.companyName).toBe('Acme')
  })

  it('keeps answers the person must have changed, and all of a finished form', () => {
    const { intake } = reloadOld({ ...prefilled, hasValidId: 'expired_or_missing' }, false)
    expect(intake.hasValidId).toBe('expired_or_missing')
    expect(reloadOld(prefilled, true).intake).toMatchObject(prefilled)
  })

  it('translates renamed separation reasons', () => {
    const { intake } = reloadOld({ separationReason: 'fired_misconduct' }, true)
    expect(intake.separationReason).toBe('fired_rule_violation')
  })
})

describe('unanswered questions', () => {
  it('starts with the key questions blank, so there is no plan to show', () => {
    expect(isAnswered(DEFAULT_INTAKE)).toBe(false)
  })
})

describe('knowing whether there is anything to lose', () => {
  it('is false for a new visitor', () => {
    expect(hasSavedAnswers(createEmptyState())).toBe(false)
  })

  it('is true after one answer, even before the form is finished', () => {
    const state = createEmptyState()
    state.intake.firstName = 'Riley'
    expect(hasSavedAnswers(state)).toBe(true)
  })

  it('stays false for a cleared state even if lastSavedAt were set', () => {
    const state = { ...createEmptyState(), lastSavedAt: '2026-12-29T12:00:00.000Z' }
    expect(hasSavedAnswers(state)).toBe(false)
  })
})
