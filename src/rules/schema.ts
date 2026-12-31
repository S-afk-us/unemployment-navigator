import type { ActionCategory, ActionPriority, CompleteIntake, StateCode } from '../types/claim'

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
  /** Where we'd send the user before any manual override. */
  defaultState: StateCode
  /** States the user could plausibly file in: only places with wages behind them. */
  filingStateOptions: StateCode[]
  isInterstate: boolean
  recommendCombinedWageClaim: boolean
  hasFullRulesForRecommended: boolean
  specialProgram: 'none' | 'ucfe' | 'ucx' | 'self_employed_notice'
  headline: string
  explanation: string
  interstateNotes: string[]
  liableVsAgentNote?: string
}

export interface FilingInfo {
  /** `date_needed`: the claim is filed, but the user hasn't told us when. */
  status: 'not_filed' | 'filed' | 'date_needed'
  /** The filing date, or the first day to apply if they haven't filed yet. Null when it's needed. */
  date: Date | null
}

export interface SeveranceThreshold {
  amount: number
  /** True when we don't have the figure for this claim's year, so `amount` is the nearest one. */
  isOutdated: boolean
}

/** An official word people will meet on forms and letters, in plain language. */
export interface GlossaryTerm {
  term: string
  meaning: string
  /** Finds the word in our text. Don't use the `g` flag: it makes repeat checks skip matches. */
  pattern: RegExp
}

export interface EvaluationContext {
  intake: CompleteIntake
  today: Date
  /** The first day to apply or reopen. Usually today. */
  firstFilingDay: Date
  filing: FilingInfo
  anchorDate: Date
  routing: RoutingInfo
  baseYear: BaseYearInfo
}

export interface DueDateSpec {
  /**
   * `thisClaimWeek` counts from today but never runs past Saturday, because filing after it costs
   * the user a week. If it's too early to apply, it's the first day they can.
   * `claimFiled` counts from the filing date.
   * `nextCertification` is the day it opens, or once it's open, the last day to file it.
   */
  from: 'lastDayWorked' | 'thisClaimWeek' | 'claimFiled' | 'nextCertification' | 'determinationDate'
  offsetDays: number
  label: string
  /** A real cutoff, so say so once it has passed. Otherwise it's just a target. */
  isDeadline?: boolean
}

export interface SourceCitation {
  label: string
  url: string
  /** YYYY-MM when this official source was last verified. */
  verifiedDate: string
  /** Optional topic grouping on the State Rules page. */
  topic?: string
}

/** Something that can go wrong with a step, and how to get back on track. */
export interface Trouble {
  /** What the person would say happened, in a few words. */
  problem: string
  /** What to do now, starting with the first thing to do. */
  fix: string
  source?: SourceCitation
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
  /** Every step needs this, so nobody gets stuck without a way forward. */
  troubles: Trouble[]
  source?: SourceCitation
  appliesWhen: (ctx: EvaluationContext) => boolean
}

export interface EligibilityFlagRule {
  id: string
  severity: 'positive' | 'caution' | 'blocker' | 'info'
  title: string
  detail: string
  tip: string
  source?: SourceCitation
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

/** Something out of the ordinary that changes what people should do, such as an outage. */
export interface ServiceAlert {
  title: string
  detail: string
  source: SourceCitation
  /** The state can't take new claims, so telling people to file now would be wrong. */
  newClaimsPaused?: boolean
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
  spanishCertificationPhone?: string
  workforcePortalName?: string
  workforcePortalUrl?: string
  /** Omit if it depends on the state. */
  waitingWeek?: boolean
  /** Omit if it depends on the state. */
  certificationCadence?: 'weekly' | 'biweekly'
  appealDays?: number
  /** Whether an appeal deadline on a weekend moves to the next business day. */
  appealRollsToBusinessDay?: boolean
  /**
   * For states where each week's certification opens the next Sunday and closes that Saturday,
   * starting the Sunday after someone files. Omit if we haven't verified the state's rule.
   */
  certificationWindow?: { closes: string; firstNote: string }
  /** Applying in a week when you worked about full time gets the claim's first week denied. */
  waitAfterFullWeek?: boolean
  serviceAlert?: ServiceAlert
  /** Benefit-year week in which work searches start. Omit if not verified. */
  workSearchStartWeek?: number
  /** Checklist items that match timeline milestones, so ticking one off updates both. */
  timelineActionIds?: { registration?: string; appeal?: string }
  getSeveranceThreshold?: (claimEffectiveDate: Date) => SeveranceThreshold
  boardAppealDays?: number
  courtAppealDays?: number
  workforceRegistrationDays?: number
  workSearchSummary?: string
  severanceSummary?: string
  baseYearRuleSummary?: string
  lastVerifiedDate: string
  /** Authoritative public sources (.gov agencies, official handbooks, statutes). */
  sources: SourceCitation[]
  /** Official words that are used, or defined, differently in this state. */
  terms?: GlossaryTerm[]
  actionRules: ActionRule[]
  eligibilityFlags: EligibilityFlagRule[]
  documentRules: DocumentRule[]
}

export interface ResolvedAction extends Omit<ActionRule, 'appliesWhen' | 'dueDate'> {
  computedDueDate: string | null
  /** Days from today until it's due. Negative once it has passed, null if we have no date. */
  dueInDays: number | null
  /** What the date is, such as "21-day appeal deadline". */
  dueName: string | null
  /** A real cutoff, as opposed to a target or a date something opens. */
  isDeadline: boolean
  /** Comes around again, so checking it off once doesn't finish it. */
  recurs: boolean
  /** A certification that can be filed now, so its date is the last day to file it. */
  isOpenNow: boolean
  /** Doing it before its date would hurt their claim. */
  mustWait: boolean
  /** Has a strict deadline that we can't work out, so the person has to read it off their notice. */
  deadlineOnNotice: boolean
}

export interface ResolvedFlag extends Omit<EligibilityFlagRule, 'appliesWhen'> {}

export interface ResolvedDocument extends Omit<DocumentRule, 'appliesWhen'> {}

export interface TimelineMilestone {
  id: string
  /** Checklist action this milestone tracks, if any. */
  actionId?: string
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
  spanishCertificationPhone?: string
  summaryLines: Array<{ label: string; value: string }>
  scriptPoints: string[]
  questionsToAsk: string[]
  recordKeepReminder: string
}

/** The first thing the plan says, written for where the person is in the process. */
export interface PlanIntro {
  headline: string
  explanation: string
  notes: string[]
}

export interface ActionPlan {
  statePack: StateRulePack
  intro: PlanIntro
  routing: RoutingInfo
  filing: FilingInfo
  baseYear: BaseYearInfo
  actions: ResolvedAction[]
  eligibilityFlags: ResolvedFlag[]
  documents: ResolvedDocument[]
  timeline: TimelineMilestone[]
  phoneKit: PhonePrepKit
  generatedAt: string
}
