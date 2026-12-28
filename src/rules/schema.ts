import type { ActionCategory, ActionPriority, ClaimIntake, StateCode } from '../types/claim'

export interface BaseYearInfo {
  quarterLabel: string
  startDateLabel: string
  endDateLabel: string
  excludedQuarterLabel: string
  filingQuarterLabel: string
  explanation: string
}

export interface RoutingInfo {
  recommendedState: StateCode
  residenceState: StateCode
  primaryWorkState: StateCode
  allWorkStates: StateCode[]
  isInterstate: boolean
  recommendCombinedWageClaim: boolean
  hasFullRulesForRecommended: boolean
  specialProgram: 'none' | 'ucfe' | 'ucx' | 'self_employed_notice'
  headline: string
  explanation: string
  interstateNotes: string[]
  liableVsAgentNote?: string
}

export interface EvaluationContext {
  intake: ClaimIntake
  today: Date
  anchorDate: Date
  routing: RoutingInfo
  baseYear: BaseYearInfo
}

export interface DueDateSpec {
  from: 'lastDayWorked' | 'today' | 'determinationDate'
  offsetDays: number
  label: string
}

export interface ActionRule {
  id: string
  category: ActionCategory
  priority: ActionPriority
  title: string
  summary: string
  whyItMatters: string
  timingLabel: string
  dueDate?: DueDateSpec
  officialLink?: {
    label: string
    url: string
  }
  phoneInfo?: {
    label: string
    number: string
    hours?: string
  }
  formCode?: string
  substeps?: string[]
  phoneScript?: string[]
  appliesWhen: (ctx: EvaluationContext) => boolean
}

export interface EligibilityFlagRule {
  id: string
  severity: 'positive' | 'caution' | 'blocker' | 'info'
  title: string
  detail: string
  tip: string
  appliesWhen: (ctx: EvaluationContext) => boolean
}

export interface DocumentRule {
  id: string
  label: string
  whyNeeded: string
  whereToFind: string
  requirement: 'essential' | 'if_applicable' | 'helpful'
  appliesWhen: (ctx: EvaluationContext) => boolean
}

export interface StateRulePack {
  code: StateCode
  name: string
  coverage: 'full' | 'routing_only'
  agencyName: string
  agencyShortName: string
  officialPortalUrl: string
  portalName: string
  handbookUrl?: string
  helplinePhone?: string
  helplineHours?: string
  automatedPhoneLabel?: string
  automatedPhone?: string
  virtualAssistantPhone?: string
  workforcePortalName?: string
  workforcePortalUrl?: string
  waitingWeek: boolean
  certificationCadence: 'weekly' | 'biweekly'
  appealDays?: number
  boardAppealDays?: number
  courtAppealDays?: number
  workforceRegistrationDays?: number
  workSearchSummary?: string
  severanceSummary?: string
  baseYearRuleSummary?: string
  lastVerifiedDate: string
  reviewerNote: string
  expansionNotes: string
  actionRules: ActionRule[]
  eligibilityFlags: EligibilityFlagRule[]
  documentRules: DocumentRule[]
}

export interface ResolvedAction extends Omit<ActionRule, 'appliesWhen' | 'dueDate'> {
  computedDueDate: string | null
  computedDueLabel: string | null
  isUrgentDate: boolean
}

export interface ResolvedFlag extends Omit<EligibilityFlagRule, 'appliesWhen'> {}

export interface ResolvedDocument extends Omit<DocumentRule, 'appliesWhen'> {}

export interface TimelineMilestone {
  id: string
  title: string
  dateLabel: string
  relativeLabel: string
  detail: string
  status: 'now' | 'upcoming' | 'deadline' | 'ongoing' | 'overdue'
  anchorKind: 'last_day' | 'today' | 'determination' | 'derived'
}

export interface PhonePrepKit {
  agencyName: string
  primaryNumber: string
  hours: string
  automatedOption?: { label: string; number: string }
  virtualAssistant?: string
  summaryLines: Array<{ label: string; value: string }>
  scriptPoints: string[]
  questionsToAsk: string[]
  recordKeepReminder: string
}

export interface ActionPlan {
  statePack: StateRulePack
  routing: RoutingInfo
  baseYear: BaseYearInfo
  actions: ResolvedAction[]
  eligibilityFlags: ResolvedFlag[]
  documents: ResolvedDocument[]
  timeline: TimelineMilestone[]
  phoneKit: PhonePrepKit
  generatedAt: string
}
