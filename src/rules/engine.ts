import {
  fillSkipped,
  hasDecision,
  isDischargeReason,
  type AnsweredIntake,
  type ClaimIntake,
  type SeparationReason,
  type StateCode,
} from '../types/claim'
import { dropBadDates } from './dateChecks'
import {
  addDays,
  adjustForWeekend,
  computeStandardBaseYear,
  countDays,
  daysBetween,
  formatCompactDate,
  formatShortDate,
  getClaimWeekStart,
  getNextSunday,
  parseLocalDate,
} from './dateUtils'
import { getFirstFilingDay } from './filingDay'
import type {
  ActionPlan,
  DocumentRule,
  DueDateSpec,
  EvaluationContext,
  FilingInfo,
  PhonePrepKit,
  PlanIntro,
  ResolvedAction,
  RoutingInfo,
  StateRulePack,
  TimelineMilestone,
} from './schema'
import { getStateName, getStatePack } from './states/registry'

/** Works out what we know about when the claim was filed. */
function resolveFiling(intake: AnsweredIntake, today: Date, firstFilingDay: Date): FilingInfo {
  if (intake.claimStage === 'not_yet') return { status: 'not_filed', date: firstFilingDay }
  const filed = parseLocalDate(intake.claimFiledDate)
  if (!filed || daysBetween(today, filed) > 0) return { status: 'date_needed', date: null }
  return { status: 'filed', date: filed }
}

function getResidenceName(code: StateCode): string {
  return code === 'OTHER' ? 'your home state' : getStateName(code)
}

function getWorkStateName(code: StateCode): string {
  return code === 'OTHER' ? 'your work state' : getStateName(code)
}

function workedFromHomeForOutOfStateCompany(intake: ClaimIntake): boolean {
  return (
    intake.workArrangement === 'remote_different_state' &&
    intake.residenceState !== intake.primaryWorkState
  )
}

/**
 * The state a claim most likely belongs to. Unemployment coverage generally follows where
 * the work is physically done (U.S. DOL, UIPL 20-04), so someone working from home is
 * covered at home, not where the company is.
 */
export function getDefaultFilingState(intake: ClaimIntake): StateCode {
  return workedFromHomeForOutOfStateCompany(intake)
    ? intake.residenceState
    : intake.primaryWorkState
}

/**
 * Normalizes state-specific severance threshold answers when the filing state doesn't have
 * a verified threshold (so underlying state matches what the dropdown shows).
 */
export function normalizeIntakeForFilingState(intake: ClaimIntake): ClaimIntake {
  const pack = getStatePack(getDefaultFilingState(intake))
  if (
    !pack.getSeveranceThreshold &&
    (intake.receivingSeverance === 'under_threshold' ||
      intake.receivingSeverance === 'over_threshold')
  ) {
    return { ...intake, receivingSeverance: 'unsure' }
  }
  return intake
}

const CHECK_WITH_PAYROLL =
  'Not sure? Ask your employer’s payroll or HR which state they reported your unemployment insurance wages to. Don’t rely on Box 15 of your W-2: it shows state income tax, which can be a different state.'

function evaluateRouting(
  intake: ClaimIntake,
  overrideState: StateCode | null,
): RoutingInfo {
  const { residenceState, primaryWorkState } = intake
  const residenceName = getResidenceName(residenceState)

  const workedFromHome = workedFromHomeForOutOfStateCompany(intake)
  const defaultState = getDefaultFilingState(intake)

  const uniqueWorkStates = Array.from(new Set([defaultState, ...intake.otherWorkStates]))
  const filingStateOptions = Array.from(new Set([...uniqueWorkStates, primaryWorkState]))

  const isMultiWorkState = uniqueWorkStates.length > 1
  const isInterstate =
    isMultiWorkState || residenceState !== defaultState || workedFromHome

  const recommendedState: StateCode =
    overrideState && filingStateOptions.includes(overrideState) ? overrideState : defaultState
  const recPack = getStatePack(recommendedState)

  let specialProgram: RoutingInfo['specialProgram'] = 'none'
  if (intake.employmentType === 'federal') specialProgram = 'ucfe'
  else if (intake.employmentType === 'military') specialProgram = 'ucx'
  else if (intake.employmentType === 'self_employed_1099') specialProgram = 'self_employed_notice'

  const interstateNotes: string[] = []
  const recName = getWorkStateName(recommendedState)
  let headline = `File in ${recName}`
  let explanation = ''

  if (!isInterstate && recommendedState === 'OTHER') {
    headline = 'File with the state where you worked'
    explanation = 'Use the official state finder to get to the right unemployment site.'
  } else if (!isInterstate) {
    explanation = `Because you live in ${residenceName} and worked solely in ${getWorkStateName(primaryWorkState)}, file directly with ${recPack.agencyShortName}.`
  } else if (isMultiWorkState) {
    const names = uniqueWorkStates.map(getWorkStateName).join(', ')
    headline = `You worked in more than one state. Start with ${recName}`
    explanation = `You reported working in multiple states over the last 18 months (${names}). Instead of filing separate claims, you can usually combine your wages into ONE claim that one state pays.`
    interstateNotes.push(
      `Usually you file in the state where you worked most recently (or where you expect the highest weekly benefit), then request a Combined Wage Claim (CWC) to pull in wages from: ${uniqueWorkStates
        .filter((s) => s !== recommendedState)
        .map(getStateName)
        .join(', ')}.`,
    )
    interstateNotes.push(
      'Do NOT open two competing regular unemployment claims for the same weeks in two different states.',
    )
  } else if (workedFromHome) {
    headline =
      recommendedState === defaultState
        ? `You’ll generally file in ${residenceName}, where you did the work`
        : `You chose ${recName}, but remote workers generally file in ${residenceName}`
    explanation = `You worked from home in ${residenceName} for a company in ${getWorkStateName(primaryWorkState)}. Unemployment coverage generally follows where you physically did the work, not where the company is.`
  } else {
    headline = `You’ll generally file in ${getWorkStateName(primaryWorkState)}, where you did the work`
    explanation = `Unemployment is generally paid by the state where you physically did the work (${getWorkStateName(primaryWorkState)}), not where you live (${residenceName}).`
    interstateNotes.push(
      `Did you actually do this job from home in ${residenceName}? Edit your info and choose "Remote from home (company in another state)", because your claim would usually belong with ${residenceName} instead.`,
    )
  }

  if (workedFromHome) {
    interstateNotes.push(
      `If you also regularly worked on-site in ${getWorkStateName(primaryWorkState)}, the answer can change, so confirm before you file.`,
    )
  }
  if (isInterstate || intake.workArrangement === 'remote_different_state') {
    interstateNotes.push(CHECK_WITH_PAYROLL)
  }

  let liableVsAgentNote: string | undefined
  if (residenceState === recommendedState) {
    if (isMultiWorkState) {
      const otherNames = uniqueWorkStates
        .filter((s) => s !== recommendedState)
        .map(getStateName)
        .join(', ')
      liableVsAgentNote = `You are filing in ${getStateName(recommendedState)}, where you live. It pays your claim and can ask ${otherNames} for the wages you earned there. You will register for job-search services locally in ${getStateName(recommendedState)}.`
    }
  } else if (residenceState === 'PA') {
    liableVsAgentNote = `${getStateName(recommendedState)} is likely the state that pays your claim. Letters may call it the “liable state.” Because you live in Pennsylvania, you will usually register for job-search services locally with PA CareerLink®. Confirm this with ${recPack.agencyShortName}.`
  } else if (recommendedState === 'PA') {
    liableVsAgentNote = `Pennsylvania pays your claim, even though you live in another state. Letters may call it the “liable state.” If you commute into Pennsylvania for work, PA requires you to register on PA CareerLink®. If the area where you’ll look for work is outside Pennsylvania, register with that state’s employment service instead. Either way, do it within 30 days of filing.`
  } else {
    liableVsAgentNote = `${getStateName(recommendedState)} pays your claim. Letters may call it the “liable state.” You live in ${residenceName}, so register with your home state’s local workforce center if required.`
  }

  if (specialProgram === 'ucfe') {
    interstateNotes.push(
      'Federal civilian employees (UCFE) generally file in the state of their last official duty station. If you’ve worked somewhere else since then, file in the state of that newer job. If your last duty station was outside the U.S., file where you live.',
    )
  } else if (specialProgram === 'ucx') {
    interstateNotes.push(
      'Ex-servicemembers (UCX) must be physically present in the state where they file their initial claim.',
    )
  }

  return {
    recommendedState,
    residenceState,
    primaryWorkState,
    allWorkStates: uniqueWorkStates,
    defaultState,
    filingStateOptions,
    isInterstate,
    recommendCombinedWageClaim: isMultiWorkState,
    hasFullRulesForRecommended: recPack.coverage === 'full',
    specialProgram,
    headline,
    explanation,
    interstateNotes,
    liableVsAgentNote,
  }
}

/** What to say first, which depends on how far along the person is. */
function buildIntro(
  { intake, today, firstFilingDay, routing }: EvaluationContext,
  statePack: StateRulePack,
  appeal: ResolvedAction | undefined,
): PlanIntro {
  const { headline, explanation, interstateNotes } = routing
  const startDate = formatCompactDate(firstFilingDay)
  const mustWait = daysBetween(today, firstFilingDay) > 0
  const whyWait = mustWait
    ? ` Wait until ${startDate}, because ${statePack.agencyShortName} usually denies a week when you worked about your normal hours. If you work much less than normal before then, you can do this sooner.`
    : ''
  if (intake.claimStage === 'not_yet') {
    return { headline, explanation: `${explanation}${whyWait}`, notes: interstateNotes }
  }

  const isUnlisted = statePack.code === 'OTHER'
  const claim = isUnlisted ? 'unemployment claim' : `${statePack.name} claim`
  const agency = isUnlisted ? 'your state’s unemployment office' : statePack.agencyShortName
  const deadline = appeal?.computedDueDate
  const hasPassed = (appeal?.dueInDays ?? 0) < 0
  const notes = routing.isInterstate
    ? [
        `We’ve assumed your claim is with ${agency}. If it’s with another state, follow that state’s instructions.`,
        explanation,
        ...interstateNotes,
      ]
    : interstateNotes

  switch (intake.claimStage) {
    case 'reopen_or_additional':
      return {
        headline: mustWait ? `Reopen your ${claim} on ${startDate}` : `Reopen your ${claim} this week`,
        explanation: `Sign in to your existing ${isUnlisted ? 'state' : agency} account instead of making a new one. If your benefit year has ended, you’ll need to file a new claim.${whyWait}`,
        notes,
      }
    case 'initial_submitted':
      return {
        headline: `Your ${claim} is filed. Keep certifying while you wait`,
        explanation:
          'Certify on schedule even before you’re approved, because you usually won’t be paid for weeks you skip. Open every letter right away: some have strict deadlines.',
        notes,
      }
    case 'got_determination':
      if (!deadline) {
        return {
          headline: 'Disagree with your decision? Check your appeal deadline today',
          explanation:
            'It’s printed on your notice, and it can be only days away. If you agree with the decision, you don’t need to appeal.',
          notes,
        }
      }
      return hasPassed
        ? {
            headline: `Your appeal deadline was ${deadline}`,
            explanation: `Missing it usually makes the decision final. If you disagree, contact ${agency} today and ask whether you still have options. If your notice prints a later deadline, follow the notice.`,
            notes,
          }
        : {
            headline: `Disagree with your decision? Appeal by ${deadline}`,
            explanation:
              'If you agree with it, you don’t need to appeal. Either way, keep certifying on schedule while your claim is open.',
            notes,
          }
    case 'appealing': {
      const status = !deadline
        ? 'Check the deadline printed on your notice.'
        : hasPassed
          ? `The deadline was ${deadline}. If you haven’t sent your appeal, contact ${agency} today.`
          : `Your appeal has to be in by ${deadline}.`
      return {
        headline: 'Keep your appeal on track',
        explanation: `${status} Once it’s sent, check that step off, get ready for your hearing, and keep certifying while you wait.`,
        notes,
      }
    }
  }
}

interface NextCertification {
  /** The Sunday it opens. */
  opens: Date
  /** The Saturday it closes. */
  closes: Date
  isOpen: boolean
  isFirst: boolean
}

/** Null when we haven't verified how the state schedules certifications. */
function resolveNextCertification(
  { intake, today, firstFilingDay, filing }: EvaluationContext,
  statePack: StateRulePack,
): NextCertification | null {
  if (!statePack.certificationWindow) return null
  const thisSunday = getClaimWeekStart(today)
  const isReopening = intake.claimStage === 'reopen_or_additional'
  // Without a filing date, we say last week's is open. Checking too early costs them nothing, but
  // waiting could cost a week of benefits.
  const first = isReopening
    ? getNextSunday(firstFilingDay)
    : filing.date
      ? getNextSunday(filing.date)
      : null
  const opens = first && daysBetween(first, thisSunday) < 0 ? first : thisSunday
  return {
    opens,
    closes: addDays(opens, 6),
    isOpen: daysBetween(opens, today) >= 0,
    isFirst: !isReopening && first !== null && daysBetween(first, opens) === 0,
  }
}

function resolveAppealDeadline(
  determinationDate: Date,
  appealDays: number,
  statePack: StateRulePack,
): { date: Date; adjusted: boolean } {
  const raw = addDays(determinationDate, appealDays)
  return statePack.appealRollsToBusinessDay
    ? adjustForWeekend(raw)
    : { date: raw, adjusted: false }
}

function describeDaysUntil(days: number): string {
  if (days === 0) return 'Today'
  return days === 1 ? 'Tomorrow' : `In ${days} days`
}

const ADD_FILING_DATE = 'Add your filing date in Step 4'

const CADENCE_NAMES = { weekly: 'Weekly', biweekly: 'Biweekly', unknown: '' }

function buildTimeline(
  ctx: EvaluationContext,
  statePack: StateRulePack,
): TimelineMilestone[] {
  const { intake, today, firstFilingDay, filing } = ctx
  const mustWait = daysBetween(today, firstFilingDay) > 0
  const datedEntries: Array<{ ms: TimelineMilestone; sortKey: number }> = []

  const lastDay = parseLocalDate(intake.lastDayWorked)
  if (lastDay) {
    datedEntries.push({
      sortKey: lastDay.getTime(),
      ms: {
        id: 'ms-last-day',
        title: 'Last Day Worked',
        dateLabel: formatCompactDate(lastDay),
        relativeLabel:
          daysBetween(lastDay, today) >= 0
            ? `${countDays(daysBetween(lastDay, today))} ago`
            : `in ${countDays(daysBetween(today, lastDay))}`,
        detail: 'Keep final pay stubs, hours worked, and any separation letter from this date.',
        status: 'now',
        anchorKind: 'last_day',
      },
    })
  }

  if (intake.claimStage === 'not_yet') {
    datedEntries.push({
      sortKey: firstFilingDay.getTime(),
      ms: {
        id: 'ms-file-now',
        title: `File Initial Claim (${statePack.agencyShortName})`,
        dateLabel: statePack.serviceAlert?.newClaimsPaused
          ? 'As soon as you can'
          : formatCompactDate(firstFilingDay),
        relativeLabel: statePack.serviceAlert?.newClaimsPaused
          ? 'New claims are on hold'
          : mustWait
            ? 'Wait until then'
            : 'Recommended now',
        detail: statePack.serviceAlert?.newClaimsPaused
          ? `${statePack.name} wasn’t taking new claims when we last checked. Keep checking the official site, and apply once it’s open again.`
          : mustWait
            ? `Apply on ${statePack.portalName} that week. If you apply sooner, your claim starts in a week when you were still working.`
            : `Apply on ${statePack.portalName} right away so your benefit year begins this claim week.`,
        status: 'now',
        anchorKind: 'today',
      },
    })
  } else if (intake.claimStage === 'reopen_or_additional') {
    datedEntries.push({
      sortKey: firstFilingDay.getTime(),
      ms: {
        id: 'ms-reopen-now',
        title: `Reopen Your Claim (${statePack.agencyShortName})`,
        dateLabel: formatCompactDate(firstFilingDay),
        relativeLabel: mustWait ? 'Wait until then' : 'Do this week',
        detail: `Sign in to your existing ${statePack.portalName} account ${mustWait ? 'that' : 'this'} week, so your claim covers it. Check when your benefit year ends first.`,
        status: 'now',
        anchorKind: 'today',
      },
    })
  } else {
    datedEntries.push({
      sortKey: (filing.date ?? today).getTime(),
      ms: {
        id: 'ms-filed',
        title: `Initial Claim Filed (${statePack.agencyShortName})`,
        dateLabel: filing.date ? formatCompactDate(filing.date) : 'Date needed',
        relativeLabel: filing.date ? 'Filed' : ADD_FILING_DATE,
        detail: filing.date
          ? 'Your registration deadline, work-search start, and base year are counted from this date.'
          : 'Your registration deadline, work-search start, and base year all depend on when you filed. The date is on your confirmation page or email.',
        status: 'now',
        anchorKind: 'derived',
      },
    })
  }

  const certification = resolveNextCertification(ctx, statePack)
  const needsWaitingWeek = statePack.waitingWeek && intake.claimStage !== 'reopen_or_additional'
  const certificationWindow = statePack.certificationWindow
  if (certification && certificationWindow) {
    const { opens, closes, isOpen, isFirst } = certification
    const fileBy = `You have until ${certificationWindow.closes}, ${formatCompactDate(closes)}.`
    datedEntries.push({
      sortKey: opens.getTime(),
      ms: {
        id: 'ms-first-cert',
        title: !isFirst
          ? isOpen
            ? 'Weekly Certification for Last Week'
            : 'Next Weekly Certification'
          : needsWaitingWeek
            ? 'First Weekly Certification (Unpaid Waiting Week)'
            : 'First Weekly Certification',
        dateLabel: isOpen ? `By ${formatCompactDate(closes)}` : formatCompactDate(opens),
        relativeLabel: isOpen ? 'Open now' : describeDaysUntil(daysBetween(today, opens)),
        detail: isFirst
          ? `${certificationWindow.firstNote} ${fileBy}${needsWaitingWeek ? ' File even though week 1 is an unpaid waiting week, because it only counts if you do.' : ''}`
          : `${fileBy}${isOpen ? ` Already filed it? The next one opens on ${formatCompactDate(addDays(opens, 7))}.` : ''} If you have missed any weeks, contact ${statePack.agencyShortName} right away.`,
        status: 'upcoming',
        anchorKind: 'derived',
      },
    })
  } else {
    datedEntries.push({
      sortKey: addDays(today, 7).getTime(),
      ms: {
        id: 'ms-first-cert',
        title: 'Next Benefit Certification',
        dateLabel: 'See your confirmation',
        relativeLabel: `Set by ${statePack.agencyShortName}`,
        detail: `Use the certification date ${statePack.agencyShortName} gave you when you filed, or check ${statePack.portalName}.`,
        status: 'upcoming',
        anchorKind: 'derived',
      },
    })
  }

  if (statePack.workSearchStartWeek) {
    const start = filing.date
      ? addDays(getClaimWeekStart(filing.date), (statePack.workSearchStartWeek - 1) * 7)
      : null
    const daysUntil = start ? daysBetween(today, start) : 0
    datedEntries.push({
      sortKey: (start ?? addDays(today, 14)).getTime(),
      ms: {
        id: 'ms-work-search',
        title: `Weekly Work Search Rule Begins (Week ${statePack.workSearchStartWeek})`,
        dateLabel: start
          ? formatCompactDate(start)
          : `Week ${statePack.workSearchStartWeek} of your claim`,
        relativeLabel: !start
          ? ADD_FILING_DATE
          : daysUntil > 0
            ? describeDaysUntil(daysUntil)
            : 'In effect now',
        detail: intake.expectingWrittenRecall
          ? 'You’re excused while your written return date stands. If it passes or is cancelled, start your searches the next week.'
          : statePack.workSearchSummary ?? 'Follow your state’s required weekly job-search log rules.',
        status: 'ongoing',
        anchorKind: 'derived',
      },
    })
  }

  if (
    statePack.workforceRegistrationDays &&
    !intake.expectingWrittenRecall &&
    intake.claimStage !== 'appealing'
  ) {
    const days = statePack.workforceRegistrationDays
    const portal = statePack.workforcePortalName ?? 'Workforce Portal'
    const actionId = statePack.timelineActionIds?.registration

    if (intake.claimStage === 'reopen_or_additional') {
      datedEntries.push({
        sortKey: addDays(today, 7).getTime(),
        ms: {
          id: 'ms-careerlink',
          actionId,
          title: `${portal} Registration`,
          dateLabel: 'Check your account',
          relativeLabel: 'Confirm it’s still active',
          detail: `If you registered when you first filed, confirm your ${portal} registration is still active. If you never registered, do it now.`,
          status: 'ongoing',
          anchorKind: 'derived',
        },
      })
    } else {
      const due = filing.date ? addDays(filing.date, days) : null
      const daysLeft = due ? daysBetween(today, due) : 0
      datedEntries.push({
        sortKey: (due ?? today).getTime(),
        ms: {
          id: 'ms-careerlink',
          actionId,
          title: `${portal} Registration Deadline`,
          dateLabel: due ? formatCompactDate(due) : `${days} days after you filed`,
          relativeLabel: !due
            ? ADD_FILING_DATE
            : daysLeft < 0
              ? `${countDays(-daysLeft)} past deadline!`
              : daysLeft === 0
                ? 'Due TODAY'
                : filing.status === 'filed'
                  ? `${countDays(daysLeft)} remaining`
                  : `${days} days from filing`,
          detail:
            due && daysLeft < 0
              ? `Your ${days}-day window has passed. If you haven’t registered on ${portal}, do it today, because you can lose benefits for weeks past day ${days} until you do.`
              : `Complete your full profile + resume registration on ${portal} to avoid benefit disqualification past day ${days}.`,
          status: due && daysLeft < 0 ? 'overdue' : 'deadline',
          anchorKind: 'derived',
        },
      })
    }
  }

  if (hasDecision(intake.claimStage)) {
    const detDate = parseLocalDate(intake.determinationDate)
    const actionId = statePack.timelineActionIds?.appeal
    if (detDate && statePack.appealDays) {
      const { date: appealDue, adjusted } = resolveAppealDeadline(
        detDate,
        statePack.appealDays,
        statePack,
      )
      const daysLeft = daysBetween(today, appealDue)
      datedEntries.push({
        sortKey: appealDue.getTime(),
        ms: {
          id: 'ms-appeal-deadline',
          actionId,
          title: `${statePack.appealDays}-Day Appeal Deadline`,
          dateLabel: formatCompactDate(appealDue),
          relativeLabel:
            daysLeft < 0
              ? `${countDays(-daysLeft)} past deadline!`
              : daysLeft === 0
                ? 'Due TODAY'
                : `${countDays(daysLeft)} remaining${adjusted ? ' (weekend adjusted)' : ''}`,
          detail: `Based on Determination Date ${formatCompactDate(detDate)}. Appeals must be filed by this date${adjusted ? ' (extended to next business day)' : ''}. If your notice prints a different deadline, follow the notice.`,
          status: daysLeft < 0 ? 'overdue' : 'deadline',
          anchorKind: 'determination',
        },
      })
    } else {
      datedEntries.push({
        sortKey: today.getTime(),
        ms: {
          id: 'ms-appeal-generic',
          actionId,
          title: statePack.appealDays
            ? `Appeal Window (${statePack.appealDays} Calendar Days)`
            : `${statePack.name} Appeal Deadline`,
          dateLabel: 'Check your notice today',
          relativeLabel: statePack.appealDays
            ? 'Enter date in Step 4 to calculate'
            : 'Printed on your notice',
          detail: statePack.appealDays
            ? `Add ${statePack.appealDays} calendar days to the Determination Date printed on your notice.`
            : 'We don’t have a verified appeal window for this state. Use the deadline printed on your determination notice, and act quickly: West Virginia, for example, allows only 8 days.',
          status: 'deadline',
          anchorKind: 'determination',
        },
      })
    }
  }

  datedEntries.sort((a, b) => a.sortKey - b.sortKey)
  const milestones = datedEntries.map((entry) => entry.ms)

  milestones.push({
    id: 'ms-ongoing-cert',
    title: ['Ongoing', CADENCE_NAMES[statePack.certificationCadence ?? 'unknown'], 'Certifications']
      .filter(Boolean)
      .join(' '),
    dateLabel: statePack.certificationWindow
      ? 'Every week, Sunday to Saturday'
      : 'On your state’s schedule',
    relativeLabel: 'Recurring',
    detail: 'Keep certifying while waiting for review, severance clearance, or an appeal hearing.',
    status: 'ongoing',
    anchorKind: 'derived',
  })

  return milestones
}

/** The person's job dates in words, using whichever ones they gave us. */
function describeJobDates(startDate: Date | null, lastDay: Date | null): string {
  if (startDate && lastDay) return `${formatCompactDate(startDate)} to ${formatCompactDate(lastDay)}`
  if (lastDay) return `last day ${formatCompactDate(lastDay)}, have your start date ready`
  if (startDate) return `started ${formatCompactDate(startDate)}, have your last day ready`
  return 'have both dates ready'
}

function buildPhoneKit(
  ctx: EvaluationContext,
  statePack: StateRulePack,
): PhonePrepKit {
  const { intake, routing, filing, baseYear } = ctx
  const startDate = parseLocalDate(intake.startDate)
  const lastDay = parseLocalDate(intake.lastDayWorked)
  const summaryLines: Array<{ label: string; value: string }> = [
    { label: 'Filing State', value: `${statePack.name} (${statePack.code})` },
    { label: 'Residence State', value: getStateName(intake.residenceState) },
    {
      label: 'All Work States (18 mos)',
      value: routing.allWorkStates.map(getStateName).join(', '),
    },
    {
      label: 'Estimated Base Year',
      value:
        filing.status === 'date_needed'
          ? 'Add your filing date to calculate'
          : baseYear.quarterLabel,
    },
  ]

  if (intake.residenceState === 'PA' && intake.county.trim()) {
    summaryLines.push({ label: 'County', value: intake.county.trim() })
  }
  if (intake.preferredLanguage !== 'en') {
    summaryLines.push({
      label: 'Language Help',
      value: intake.preferredLanguage === 'es' ? 'Spanish (Español)' : 'Interpreter needed',
    })
  }
  if (intake.companyName.trim()) {
    summaryLines.push({ label: 'Most Recent Employer', value: intake.companyName.trim() })
  }
  if (intake.companyLocation.trim()) {
    summaryLines.push({ label: 'Employer Location', value: intake.companyLocation.trim() })
  }
  if (intake.multipleEmployersLast18Months) {
    summaryLines.push({
      label: 'Employers (18 mos)',
      value: 'More than one. List every one on your claim.',
    })
  }
  if (intake.jobTitle.trim()) {
    summaryLines.push({ label: 'Job Title', value: intake.jobTitle.trim() })
  }
  if (startDate) {
    summaryLines.push({ label: 'Start Date', value: formatShortDate(startDate) })
  }
  if (lastDay) {
    summaryLines.push({ label: 'Last Day Worked', value: formatShortDate(lastDay) })
  }
  summaryLines.push({
    label: 'Reason for Separation',
    value: formatSeparationLabel(intake.separationReason),
  })
  if (intake.claimStage === 'reopen_or_additional') {
    summaryLines.push({
      label: 'Filing Status',
      value: 'Reopening an existing claim',
    })
  }
  if (intake.needsBackdate !== 'no') {
    const targetDate = intake.backdateTargetDate
      ? parseLocalDate(intake.backdateTargetDate)
      : null
    summaryLines.push({
      label: 'Backdating Request',
      value:
        intake.needsBackdate === 'yes'
          ? targetDate
            ? `Yes — target date ${formatCompactDate(targetDate)}`
            : 'Yes — request needed'
          : `Unsure — ask ${statePack.agencyShortName}`,
    })
  }
  if (intake.overpaymentStatus !== 'none') {
    const opLabels: Record<ClaimIntake['overpaymentStatus'], string> = {
      none: 'None',
      non_fault: 'Yes — Non-fault overpayment',
      fault_or_fraud: 'Yes — Fault / fraud overpayment',
      unsure: 'Yes — Unsure of classification',
    }
    summaryLines.push({
      label: 'Current Overpayment',
      value: opLabels[intake.overpaymentStatus],
    })
  }
  if (intake.receivingSeverance !== 'none') {
    const sevLabels: Record<ClaimIntake['receivingSeverance'], string> = {
      none: 'None',
      under_threshold: 'Yes — under PA threshold',
      over_threshold: 'Yes — over PA threshold',
      unsure: 'Yes — unsure of impact',
    }
    const paidAs: Record<ClaimIntake['severanceFormat'], string> = {
      na: '',
      lump_sum: ' (one lump sum)',
      continued_payroll: ' (regular payroll checks)',
    }
    const status = statePack.getSeveranceThreshold
      ? sevLabels[intake.receivingSeverance]
      : `Yes — ask ${statePack.agencyShortName} how it affects benefits`
    summaryLines.push({
      label: 'Severance Status',
      value: `${status}${paidAs[intake.severanceFormat]}`,
    })
  }
  const otherPayments = [
    intake.receivingPtoPayout && 'Vacation / PTO payout',
    intake.receivingPension && 'Pension / retirement',
    intake.receivingWorkersComp && 'Workers’ Compensation',
  ].filter(Boolean)
  if (otherPayments.length > 0) {
    summaryLines.push({ label: 'Other Payments to Report', value: otherPayments.join(', ') })
  }

  const scriptPoints: string[] = [
    `"Hi, I’m calling about my unemployment claim. I have my name, confirmation number, and W-2 details ready."`,
    `Be ready to confirm your mailing address, phone number, and last employer’s exact dates (${describeJobDates(startDate, lastDay)}).`,
  ]
  if (intake.preferredLanguage === 'es') {
    scriptPoints.unshift(
      '"Necesito un intérprete de español, por favor." (I need a Spanish interpreter, please.)',
    )
  } else if (intake.preferredLanguage === 'other') {
    scriptPoints.unshift('Ask for an interpreter first: "I need an interpreter. I speak [language]."')
  }
  if (routing.recommendCombinedWageClaim) {
    scriptPoints.push(
      `"I worked in ${routing.allWorkStates.map(getStateName).join(' and ')} during the last 18 months. Should I request a Combined Wage Claim (CWC) to transfer my out-of-state wages?"`,
    )
  }
  if (intake.needsBackdate === 'yes') {
    const bdDate = intake.backdateTargetDate ? intake.backdateTargetDate : '[earlier date]'
    scriptPoints.push(
      `"I also need to request backdating to ${bdDate} because [brief, specific reason]. What documentation should I upload?"`,
    )
  }
  if (intake.overpaymentStatus !== 'none') {
    scriptPoints.push(
      `"I have an existing overpayment balance and want to confirm my exact balance, whether it is fault or non-fault, how weekly offsets/penalty weeks apply, and what my options are for paying it back."`,
    )
  }
  if (intake.receivingSeverance !== 'none') {
    scriptPoints.push(
      `"I am receiving severance pay and want to confirm it is reported properly and whether it falls under the state exemption threshold."`,
    )
  }
  if (
    isDischargeReason(intake.separationReason) ||
    intake.separationReason.startsWith('quit_')
  ) {
    scriptPoints.push(
      `Stick to short, factual dates and events — avoid guessing or emotional wording. Offer to upload written documentation if needed.`,
    )
  }

  const questionsToAsk = [
    'Are there any open eligibility issues, identity holds, or missing employer responses on my claim?',
    'Do you need any additional forms or documents from me — and where/when is the deadline to upload them?',
    'Are all of my base-year employers and wages showing correctly?',
    'Should I keep filing weekly certifications while this issue is being reviewed?',
    'May I have your name/representative ID and a reference number for today’s call?',
  ]

  return {
    agencyName: statePack.agencyName,
    primaryNumber: statePack.helplinePhone ?? 'Check official state portal',
    hours: statePack.helplineHours ?? 'Check official state portal for local hours',
    automatedOption:
      statePack.automatedPhone && statePack.automatedPhoneLabel
        ? { label: statePack.automatedPhoneLabel, number: statePack.automatedPhone }
        : undefined,
    virtualAssistant: statePack.virtualAssistantPhone,
    spanishCertificationPhone:
      intake.preferredLanguage === 'es' ? statePack.spanishCertificationPhone : undefined,
    summaryLines,
    scriptPoints,
    questionsToAsk,
    recordKeepReminder:
      'Write down the date, time, call duration, representative name/ID, and every instruction they give you. Keep this sheet with your confirmation PDF.',
  }
}

export function formatSeparationLabel(reason: SeparationReason): string {
  const labels: Record<SeparationReason, string> = {
    layoff: 'Laid off / lack of work',
    reduced_hours: 'Hours significantly reduced',
    contract_ended: 'Temp / seasonal / contract ended',
    fired_rule_violation: 'Discharged — Rule Violation',
    fired_absenteeism: 'Discharged — Absenteeism',
    fired_drug_test: 'Discharged — Failure of Drug Test',
    fired_unsatisfactory_performance: 'Discharged — Unsatisfactory Work Performance',
    fired_negative_attitude: 'Discharged — Negative Attitude',
    fired_equipment_damage: 'Discharged — Damage to Equipment and Property',
    fired_harassment: 'Discharged — Harassment of Others',
    fired_unknown_reason: 'Discharge — Unknown Reason',
    fired_not_good_fit: 'Discharged — Not a Good Fit',
    quit_work_conditions: 'Quit (work conditions, pay cut, or safety)',
    quit_personal: 'Quit (health, relocation, or personal)',
    quit_new_job: 'Quit (accepted another job that fell through)',
    unsure: 'Unsure / mixed reason',
  }
  return labels[reason]
}

const PRIORITY_RANK: Record<ResolvedAction['priority'], number> = {
  critical: 0,
  high: 1,
  recommended: 2,
  conditional: 3,
}

/** Within the same priority, the soonest date comes first and undated steps come last. */
function bySoonest(a: ResolvedAction, b: ResolvedAction): number {
  const byPriority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  if (byPriority !== 0) return byPriority
  // A deadline we can't work out could be today, so it goes ahead of the dates we know.
  const days = (action: ResolvedAction) =>
    action.deadlineOnNotice ? -Infinity : (action.dueInDays ?? Infinity)
  return days(a) === days(b) ? 0 : days(a) - days(b)
}

const REQUIREMENT_RANK: Record<DocumentRule['requirement'], number> = {
  essential: 0,
  if_applicable: 1,
  helpful: 2,
}

/** Turns a rule's due-date spec into a date and label, or null if we can't know it yet. */
function resolveDueDate(
  spec: DueDateSpec,
  ctx: EvaluationContext,
  statePack: StateRulePack,
): { date: Date; daysLeft: number; isOpenNow: boolean; mustWait: boolean } | null {
  const { intake, today, firstFilingDay, filing } = ctx
  let date: Date | null = null
  let isOpenNow = false
  let mustWait = false

  switch (spec.from) {
    case 'lastDayWorked': {
      const lastDay = parseLocalDate(intake.lastDayWorked)
      date = lastDay && addDays(lastDay, spec.offsetDays)
      break
    }
    case 'thisClaimWeek': {
      mustWait = daysBetween(today, firstFilingDay) > 0
      const target = addDays(today, spec.offsetDays)
      const saturday = addDays(getClaimWeekStart(today), 6)
      date = mustWait ? firstFilingDay : target > saturday ? saturday : target
      break
    }
    case 'claimFiled':
      // A reopened claim's filing date is from months ago, so counting from it would mislead.
      if (filing.date && intake.claimStage !== 'reopen_or_additional') {
        date = addDays(filing.date, spec.offsetDays)
      }
      break
    case 'nextCertification': {
      const next = resolveNextCertification(ctx, statePack)
      isOpenNow = next?.isOpen ?? false
      date = next && (next.isOpen ? next.closes : next.opens)
      break
    }
    case 'determinationDate': {
      const determined = parseLocalDate(intake.determinationDate)
      if (determined) {
        date = resolveAppealDeadline(determined, spec.offsetDays, statePack).date
      }
      break
    }
  }
  return date && { date, daysLeft: daysBetween(today, date), isOpenNow, mustWait }
}

export function evaluateClaimPlan(
  answers: AnsweredIntake,
  overrideState: StateCode | null = null,
  today: Date = new Date(),
): ActionPlan {
  const intake = dropBadDates(fillSkipped(answers), today)
  const routing = evaluateRouting(intake, overrideState)
  const statePack = getStatePack(routing.recommendedState)
  const firstFilingDay = getFirstFilingDay(intake, statePack, today)
  const filing = resolveFiling(intake, today, firstFilingDay)
  const baseYear = computeStandardBaseYear(filing.date ?? today)
  const anchorDate = parseLocalDate(intake.lastDayWorked) ?? today

  const ctx: EvaluationContext = {
    intake,
    today,
    firstFilingDay,
    filing,
    anchorDate,
    routing,
    baseYear,
  }

  const appealActionId = statePack.timelineActionIds?.appeal
  const actions: ResolvedAction[] = statePack.actionRules
    .filter((rule) => rule.appliesWhen(ctx))
    .map((rule) => {
      const due = rule.dueDate ? resolveDueDate(rule.dueDate, ctx, statePack) : null
      const deadlineOnNotice = !due && rule.id === appealActionId
      const { appliesWhen: _applies, dueDate: _due, ...rest } = rule
      return {
        ...rest,
        computedDueDate: due ? formatCompactDate(due.date) : null,
        dueInDays: due?.daysLeft ?? null,
        dueName: rule.dueDate?.label ?? null,
        isDeadline: Boolean(rule.dueDate?.isDeadline),
        recurs: rule.dueDate?.from === 'nextCertification',
        isOpenNow: due?.isOpenNow ?? false,
        mustWait: due?.mustWait ?? false,
        deadlineOnNotice,
      }
    })
    .sort(bySoonest)

  const eligibilityFlags = statePack.eligibilityFlags
    .filter((flag) => flag.appliesWhen(ctx))
    .map(({ appliesWhen: _a, ...rest }) => rest)

  const documents = statePack.documentRules
    .filter((doc) => doc.appliesWhen(ctx))
    .map(({ appliesWhen: _a, ...rest }) => rest)
    .sort((a, b) => REQUIREMENT_RANK[a.requirement] - REQUIREMENT_RANK[b.requirement])

  const timeline = buildTimeline(ctx, statePack)
  const phoneKit = buildPhoneKit(ctx, statePack)
  const appeal = actions.find((action) => action.id === appealActionId)

  return {
    statePack,
    intro: buildIntro(ctx, statePack, appeal),
    routing,
    filing,
    baseYear,
    actions,
    eligibilityFlags,
    documents,
    timeline,
    phoneKit,
    generatedAt: today.toISOString(),
  }
}
