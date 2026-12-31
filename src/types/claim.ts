export type StateCode = 'PA' | 'NJ' | 'NY' | 'OH' | 'DE' | 'MD' | 'WV' | 'VA' | 'OTHER'

export type ActionCategory =
  | 'file_online'
  | 'phone_appointment'
  | 'forms_documents'
  | 'certification'
  | 'follow_up_appeal'

export type ActionPriority = 'critical' | 'high' | 'recommended' | 'conditional'

export type SeparationReason =
  | 'layoff'
  | 'reduced_hours'
  | 'contract_ended'
  | 'fired_rule_violation'
  | 'fired_absenteeism'
  | 'fired_drug_test'
  | 'fired_unsatisfactory_performance'
  | 'fired_negative_attitude'
  | 'fired_equipment_damage'
  | 'fired_harassment'
  | 'fired_unknown_reason'
  | 'fired_not_good_fit'
  | 'quit_work_conditions'
  | 'quit_personal'
  | 'quit_new_job'
  | 'unsure'

export const DISCHARGE_REASONS: readonly SeparationReason[] = [
  'fired_rule_violation',
  'fired_absenteeism',
  'fired_drug_test',
  'fired_unsatisfactory_performance',
  'fired_negative_attitude',
  'fired_equipment_damage',
  'fired_harassment',
  'fired_unknown_reason',
  'fired_not_good_fit',
]

export function isDischargeReason(reason: SeparationReason): boolean {
  return DISCHARGE_REASONS.includes(reason)
}

export type EmploymentType =
  | 'w2'
  | 'federal'
  | 'military'
  | 'self_employed_1099'
  | 'mixed'
  | 'unsure'

export type ClaimStage =
  | 'not_yet'
  | 'reopen_or_additional'
  | 'initial_submitted'
  | 'got_determination'
  | 'appealing'

/** A choice that can be '' starts blank, so a skipped question never looks answered. */
export interface ClaimIntake {
  // Step 1: Personal & Location (intentionally NO SSN, NO bank/routing numbers, NO passwords)
  firstName: string
  residenceState: StateCode
  county: string
  preferredLanguage: 'en' | 'es' | 'other'
  hasValidId: 'yes' | 'expired_or_missing' | 'unsure' | ''
  prefersDirectDeposit: 'direct_deposit' | 'debit_card' | 'unsure' | ''
  workAuthorization: 'citizen' | 'work_authorized' | 'unsure' | ''

  // Step 2: Work History & States (Last 18 Months)
  primaryWorkState: StateCode
  otherWorkStates: StateCode[]
  workArrangement:
    | 'onsite'
    | 'remote_same_state'
    | 'remote_different_state'
    | 'commuted_across_border'
    | ''
  employmentType: EmploymentType | ''
  baseYearWages: 'under_min' | 'modest' | 'solid' | 'unsure'
  weeksWorkedInBaseYear: 'under_18' | '18_plus' | 'unsure' | ''
  currentlyWorkingPartTime: boolean
  unionMember: boolean
  expectingWrittenRecall: boolean
  workedForSchool: boolean

  // Step 3: Employer & Job Info (optional display details for Prep Kit / Print)
  companyName: string
  companyLocation: string
  jobTitle: string
  startDate: string
  lastDayWorked: string
  feinStatus: 'yes' | 'on_w2' | 'no_unsure' | ''
  hasEmployerContact: boolean
  multipleEmployersLast18Months: boolean

  // Step 4: Reason for Separation & Status
  /** Empty until answered. It decides most of the plan, so we never assume it. */
  separationReason: SeparationReason | ''
  receivingSeverance: 'none' | 'under_threshold' | 'over_threshold' | 'unsure'
  severanceFormat: 'na' | 'lump_sum' | 'continued_payroll'
  receivingPtoPayout: boolean
  receivingPension: boolean
  receivingWorkersComp: boolean
  hasSeparationNotice: boolean
  /** Empty until answered, for the same reason. */
  claimStage: ClaimStage | ''
  /** Date the initial claim was filed. Empty until filed, or when the user hasn't told us yet. */
  claimFiledDate: string
  determinationDate: string
  overpaymentStatus: 'none' | 'non_fault' | 'fault_or_fraud' | 'unsure'
  needsBackdate: 'no' | 'yes' | 'unsure'
  backdateTargetDate: string
}

/** An intake with the two answers a plan can't be built without. */
export interface AnsweredIntake extends ClaimIntake {
  separationReason: SeparationReason
  claimStage: ClaimStage
}

export function isAnswered(intake: ClaimIntake): intake is AnsweredIntake {
  return intake.separationReason !== '' && intake.claimStage !== ''
}

/** Questions people can skip, in form order, with the cautious answer the rules use instead. */
const SKIPPED_ANSWERS = {
  hasValidId: 'unsure',
  prefersDirectDeposit: 'unsure',
  workAuthorization: 'unsure',
  employmentType: 'unsure',
  weeksWorkedInBaseYear: 'unsure',
  workArrangement: 'onsite',
  feinStatus: 'no_unsure',
} as const

export type SkippableField = keyof typeof SKIPPED_ANSWERS

/** An intake with no blanks left, which is what the rules read. */
export type CompleteIntake = Omit<AnsweredIntake, SkippableField> & {
  [K in SkippableField]: Exclude<ClaimIntake[K], ''>
}

export function getSkippedQuestions(intake: ClaimIntake): SkippableField[] {
  return (Object.keys(SKIPPED_ANSWERS) as SkippableField[]).filter((field) => intake[field] === '')
}

export function fillSkipped(intake: AnsweredIntake): CompleteIntake {
  const filled = { ...intake }
  for (const field of getSkippedQuestions(intake)) {
    Object.assign(filled, { [field]: SKIPPED_ANSWERS[field] })
  }
  return filled as CompleteIntake
}

/** True once the state has sent a decision, so filing paperwork no longer matters. */
export function hasDecision(stage: ClaimStage): boolean {
  return stage === 'got_determination' || stage === 'appealing'
}

export const DEFAULT_INTAKE: ClaimIntake = {
  firstName: '',
  residenceState: 'PA',
  county: '',
  preferredLanguage: 'en',
  hasValidId: '',
  prefersDirectDeposit: '',
  workAuthorization: '',

  primaryWorkState: 'PA',
  otherWorkStates: [],
  workArrangement: '',
  employmentType: '',
  baseYearWages: 'unsure',
  weeksWorkedInBaseYear: '',
  currentlyWorkingPartTime: false,
  unionMember: false,
  expectingWrittenRecall: false,
  workedForSchool: false,

  companyName: '',
  companyLocation: '',
  jobTitle: '',
  startDate: '',
  lastDayWorked: '',
  feinStatus: '',
  hasEmployerContact: true,
  multipleEmployersLast18Months: false,

  separationReason: '',
  receivingSeverance: 'none',
  severanceFormat: 'na',
  receivingPtoPayout: false,
  receivingPension: false,
  receivingWorkersComp: false,
  hasSeparationNotice: false,
  claimStage: '',
  claimFiledDate: '',
  determinationDate: '',
  overpaymentStatus: 'none',
  needsBackdate: 'no',
  backdateTargetDate: '',
}

export interface PersistedState {
  intake: ClaimIntake
  completedActionIds: string[]
  checkedDocumentIds: string[]
  preferredFilingStateOverride: StateCode | null
  lastSavedAt: string | null
  hasCompletedIntake: boolean
  /** Whether the person asked for phone alerts. Always false on the website. */
  remindersOn: boolean
}
