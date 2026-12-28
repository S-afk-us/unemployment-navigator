import { isDischargeReason, type ClaimIntake, type StateCode } from '../types/claim'
import {
  addDays,
  adjustForWeekend,
  computeStandardBaseYear,
  daysBetween,
  formatCompactDate,
  formatShortDate,
  getNextSunday,
  parseLocalDate,
} from './dateUtils'
import type {
  ActionPlan,
  EvaluationContext,
  PhonePrepKit,
  ResolvedAction,
  RoutingInfo,
  StateRulePack,
  TimelineMilestone,
} from './schema'
import { getStateName, getStatePack } from './states/registry'

function evaluateRouting(
  intake: ClaimIntake,
  overrideState: StateCode | null,
): RoutingInfo {
  const uniqueWorkStates = Array.from(
    new Set([intake.primaryWorkState, ...intake.otherWorkStates].filter(Boolean)),
  ) as StateCode[]

  const isMultiWorkState = uniqueWorkStates.length > 1
  const livesDifferentFromWork = intake.residenceState !== intake.primaryWorkState
  const isInterstate = isMultiWorkState || livesDifferentFromWork

  const recommendedState: StateCode = overrideState ?? intake.primaryWorkState
  const recPack = getStatePack(recommendedState)

  let specialProgram: RoutingInfo['specialProgram'] = 'none'
  if (intake.employmentType === 'federal') specialProgram = 'ucfe'
  else if (intake.employmentType === 'military') specialProgram = 'ucx'
  else if (intake.employmentType === 'self_employed_1099') specialProgram = 'self_employed_notice'

  const interstateNotes: string[] = []
  let headline = `File in ${recPack.name} (${recPack.code})`
  let explanation = ''

  if (!isInterstate) {
    explanation = `Because you live in ${getStateName(intake.residenceState)} and worked solely in ${getStateName(intake.primaryWorkState)}, file directly with ${recPack.agencyShortName}.`
  } else if (isMultiWorkState) {
    const names = uniqueWorkStates.map(getStateName).join(', ')
    headline = `Multi-state wages detected — consider a Combined Wage Claim (start with ${recPack.name})`
    explanation = `You reported working in multiple states over the last 18 months (${names}). Instead of filing separate claims, you can usually combine your base-year wages into ONE "paying state" claim.`
    interstateNotes.push(
      `Usually you file in the state where you worked most recently (or where you expect the strongest benefit rate), then request a Combined Wage Claim (CWC) to pull in wages from: ${uniqueWorkStates
        .filter((s) => s !== recommendedState)
        .map(getStateName)
        .join(', ')}.`,
    )
    interstateNotes.push(
      'Do NOT open two competing regular unemployment claims for the same weeks in two different states.',
    )
  } else {
    headline = `Interstate commuter / remote claim — generally file in ${getStateName(intake.primaryWorkState)}`
    explanation = `Unemployment insurance is usually paid by the state where your employer reported your W-2 wages (${getStateName(intake.primaryWorkState)}), not necessarily where you sleep (${getStateName(intake.residenceState)}).`
    interstateNotes.push(
      `If you worked remotely from ${getStateName(intake.residenceState)}, check Box 15 on your W-2 to confirm which state your employer paid unemployment tax to!`,
    )
  }

  let liableVsAgentNote: string | undefined
  if (isInterstate) {
    if (intake.residenceState === recommendedState && isMultiWorkState) {
      const otherNames = uniqueWorkStates
        .filter((s) => s !== recommendedState)
        .map(getStateName)
        .join(', ')
      liableVsAgentNote = `Combined Wage Claim in Home State: You are filing in ${getStateName(recommendedState)}, which acts as the paying (Liable) state and can request wage transfers from ${otherNames}. You will register for job-search services locally in ${getStateName(recommendedState)}.`
    } else if (intake.residenceState === 'PA' && recommendedState !== 'PA') {
      liableVsAgentNote = `Liable State vs. Residence State: ${getStateName(recommendedState)} is likely your Liable State (pays your claim). However, because you live in Pennsylvania, you still register for job-search services locally with PA CareerLink® to stay connected to local jobs.`
    } else if (recommendedState === 'PA' && intake.residenceState !== 'PA') {
      liableVsAgentNote = `Out-of-state resident filing in PA: PA acts as your Liable State. You will typically register with your home state’s (${getStateName(intake.residenceState)}) official workforce/job-service agency instead of PA CareerLink®.`
    } else {
      liableVsAgentNote = `Liable State: the state paying your claim (${getStateName(recommendedState)}). Home State: where you live (${getStateName(intake.residenceState)}). Register with your home state's local workforce center if required.`
    }
  }

  if (specialProgram === 'ucfe') {
    interstateNotes.push(
      'Federal civilian employees (UCFE) generally file in the state of their last official duty station (or state of residence if last duty station was overseas).',
    )
  } else if (specialProgram === 'ucx') {
    interstateNotes.push(
      'Ex-servicemembers (UCX) must be physically present in the state where they file their initial claim.',
    )
  }

  return {
    recommendedState,
    residenceState: intake.residenceState,
    primaryWorkState: intake.primaryWorkState,
    allWorkStates: uniqueWorkStates,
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

function buildTimeline(
  ctx: EvaluationContext,
  statePack: StateRulePack,
): TimelineMilestone[] {
  const { intake, today } = ctx
  const milestones: TimelineMilestone[] = []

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
            ? `${daysBetween(lastDay, today)} days ago`
            : `in ${Math.abs(daysBetween(lastDay, today))} days`,
        detail: 'Keep final pay stubs, hours worked, and any separation letter from this date.',
        status: 'now',
        anchorKind: 'last_day',
      },
    })
  }

  if (intake.claimStage === 'not_yet') {
    datedEntries.push({
      sortKey: today.getTime(),
      ms: {
        id: 'ms-file-now',
        title: `File Initial Claim (${statePack.agencyShortName})`,
        dateLabel: formatCompactDate(today),
        relativeLabel: 'Recommended now',
        detail: `Apply on ${statePack.portalName} right away so your benefit year begins this Sunday–Saturday claim week.`,
        status: 'now',
        anchorKind: 'today',
      },
    })
  } else if (intake.claimStage === 'reopen_or_additional') {
    datedEntries.push({
      sortKey: today.getTime(),
      ms: {
        id: 'ms-reopen-now',
        title: `Reopen / File Additional Claim (${statePack.agencyShortName})`,
        dateLabel: formatCompactDate(today),
        relativeLabel: 'Do this week',
        detail: `Sign in to your existing ${statePack.portalName} account this week so your reopened claim covers this Sunday–Saturday week (check your Benefit Year Ending date first).`,
        status: 'now',
        anchorKind: 'today',
      },
    })
  }

  const nextSun = getNextSunday(today)
  const needsWaitingWeek = statePack.waitingWeek && intake.claimStage !== 'reopen_or_additional'
  datedEntries.push({
    sortKey: nextSun.getTime(),
    ms: {
      id: 'ms-first-cert',
      title: needsWaitingWeek
        ? 'First Weekly Certification (Unpaid Waiting Week)'
        : 'First Weekly Certification',
      dateLabel: formatCompactDate(nextSun),
      relativeLabel: `In ${daysBetween(today, nextSun)} days`,
      detail: needsWaitingWeek
        ? 'File even though week 1 is an unpaid waiting week — it clears the clock for paid weeks.'
        : `Submit your ${statePack.certificationCadence} certification online or by automated phone once reopened.`,
      status: 'upcoming',
      anchorKind: 'derived',
    },
  })

  const workSearchDate = addDays(today, 14)
  datedEntries.push({
    sortKey: workSearchDate.getTime(),
    ms: {
      id: 'ms-work-search',
      title: 'Weekly Work Search Rule Begins (Week 3)',
      dateLabel: formatCompactDate(workSearchDate),
      relativeLabel: 'In 2 weeks',
      detail: intake.expectingWrittenRecall
        ? 'Check your portal to confirm whether your written recall date waives work searches.'
        : statePack.workSearchSummary ?? 'Follow your state’s required weekly job-search log rules.',
      status: 'ongoing',
      anchorKind: 'derived',
    },
  })

  if (statePack.workforceRegistrationDays && !intake.expectingWrittenRecall) {
    const rawRegDue = addDays(today, statePack.workforceRegistrationDays)
    const { date: regDue, adjusted } = adjustForWeekend(rawRegDue)
    datedEntries.push({
      sortKey: regDue.getTime(),
      ms: {
        id: 'ms-careerlink',
        title: `${statePack.workforcePortalName ?? 'Workforce Portal'} Registration Deadline`,
        dateLabel: formatCompactDate(regDue),
        relativeLabel: `${statePack.workforceRegistrationDays} days from filing${adjusted ? ' (next biz day)' : ''}`,
        detail: `Complete your full profile + resume registration on ${statePack.workforcePortalName ?? 'the state workforce portal'} to avoid benefit disqualification past day ${statePack.workforceRegistrationDays}.`,
        status: 'deadline',
        anchorKind: 'derived',
      },
    })
  }

  const detDate = parseLocalDate(intake.determinationDate)
  if (detDate && statePack.appealDays) {
    const rawAppeal = addDays(detDate, statePack.appealDays)
    const { date: appealDue, adjusted } = adjustForWeekend(rawAppeal)
    const daysLeft = daysBetween(today, appealDue)
    datedEntries.push({
      sortKey: appealDue.getTime(),
      ms: {
        id: 'ms-appeal-deadline',
        title: `${statePack.appealDays}-Day Appeal Deadline`,
        dateLabel: formatCompactDate(appealDue),
        relativeLabel:
          daysLeft < 0
            ? `${Math.abs(daysLeft)} days past deadline!`
            : daysLeft === 0
              ? 'Due TODAY'
              : `${daysLeft} days remaining${adjusted ? ' (weekend adjusted)' : ''}`,
        detail: `Based on Determination Date ${formatCompactDate(detDate)}. Appeals must be filed or postmarked by this date${adjusted ? ' (extended to next business day)' : ''}.`,
        status: daysLeft < 0 ? 'overdue' : 'deadline',
        anchorKind: 'determination',
      },
    })
  } else if (statePack.appealDays && intake.claimStage === 'got_determination') {
    datedEntries.push({
      sortKey: addDays(today, 21).getTime(),
      ms: {
        id: 'ms-appeal-generic',
        title: `Appeal Window (${statePack.appealDays} Calendar Days)`,
        dateLabel: 'Check Determination Notice',
        relativeLabel: 'Enter date in Step 4 to calculate',
        detail: `Add ${statePack.appealDays} calendar days to the Determination Date printed on your notice.`,
        status: 'deadline',
        anchorKind: 'determination',
      },
    })
  }

  datedEntries.sort((a, b) => a.sortKey - b.sortKey)
  for (const entry of datedEntries) {
    milestones.push(entry.ms)
  }

  milestones.push({
    id: 'ms-ongoing-cert',
    title: `Ongoing ${statePack.certificationCadence === 'biweekly' ? 'Biweekly' : 'Weekly'} Certifications`,
    dateLabel: 'Every Sunday–Monday',
    relativeLabel: 'Recurring',
    detail: 'Keep certifying every week while waiting for review, severance clearance, or an appeal hearing.',
    status: 'ongoing',
    anchorKind: 'derived',
  })

  return milestones
}

function buildPhoneKit(
  ctx: EvaluationContext,
  statePack: StateRulePack,
): PhonePrepKit {
  const { intake, routing, baseYear } = ctx
  const summaryLines: Array<{ label: string; value: string }> = [
    { label: 'Filing State', value: `${statePack.name} (${statePack.code})` },
    { label: 'Residence State', value: getStateName(intake.residenceState) },
    {
      label: 'All Work States (18 mos)',
      value: routing.allWorkStates.map(getStateName).join(', '),
    },
    { label: 'Computed Base Year', value: baseYear.quarterLabel },
  ]

  if (intake.companyName.trim()) {
    summaryLines.push({ label: 'Most Recent Employer', value: intake.companyName.trim() })
  }
  if (intake.jobTitle.trim()) {
    summaryLines.push({ label: 'Job Title', value: intake.jobTitle.trim() })
  }
  if (intake.lastDayWorked) {
    const ld = parseLocalDate(intake.lastDayWorked)
    if (ld) summaryLines.push({ label: 'Last Day Worked', value: formatShortDate(ld) })
  }
  summaryLines.push({
    label: 'Reason for Separation',
    value: formatSeparationLabel(intake.separationReason),
  })
  if (intake.claimStage === 'reopen_or_additional') {
    summaryLines.push({
      label: 'Filing Status',
      value: 'Reopen existing claim / file additional claim',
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
          : 'Unsure — ask PA UC',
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
    summaryLines.push({ label: 'Severance Status', value: sevLabels[intake.receivingSeverance] })
  }

  const scriptPoints: string[] = [
    `"Hi, I’m calling about my unemployment claim. I have my name, confirmation number, and W-2 details ready."`,
    `Be ready to confirm your mailing address, phone number, and last employer’s exact dates (${intake.lastDayWorked || 'have date ready'}).`,
  ]
  if (routing.recommendCombinedWageClaim) {
    scriptPoints.push(
      `"I worked in ${routing.allWorkStates.map(getStateName).join(' and ')} during the last 18 months. Should I request a Combined Wage Claim (CWC) to transfer my out-of-state wages?"`,
    )
  }
  if (intake.claimStage === 'reopen_or_additional') {
    summaryLines.push({
      label: 'Filing Status',
      value: 'Reopen existing claim / file additional claim',
    })
  }
  if (intake.needsBackdate === 'yes') {
    const bdDate = intake.backdateTargetDate ? intake.backdateTargetDate : '[earlier date]'
    scriptPoints.push(
      `"I also need to request backdating to ${bdDate} because [brief, specific reason]. What documentation should I upload?"`,
    )
  }
  if (intake.overpaymentStatus !== 'none') {
    scriptPoints.push(
      `"I have an existing overpayment balance and want to confirm my exact balance, whether it is fault or non-fault, how weekly offsets/penalty weeks apply, and if a waiver or payment plan applies."`,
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
    summaryLines,
    scriptPoints,
    questionsToAsk,
    recordKeepReminder:
      'Write down the date, time, call duration, representative name/ID, and every instruction they give you. Keep this sheet with your confirmation PDF.',
  }
}

export function formatSeparationLabel(reason: ClaimIntake['separationReason']): string {
  const labels: Record<ClaimIntake['separationReason'], string> = {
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

export function evaluateClaimPlan(
  intake: ClaimIntake,
  overrideState: StateCode | null = null,
  today: Date = new Date(),
): ActionPlan {
  const routing = evaluateRouting(intake, overrideState)
  const statePack = getStatePack(routing.recommendedState)
  const baseYear = computeStandardBaseYear(today)
  const anchorDate = parseLocalDate(intake.lastDayWorked) ?? today

  const ctx: EvaluationContext = {
    intake,
    today,
    anchorDate,
    routing,
    baseYear,
  }

  const actions: ResolvedAction[] = statePack.actionRules
    .filter((rule) => rule.appliesWhen(ctx))
    .map((rule) => {
      let computedDueDate: string | null = null
      let computedDueLabel: string | null = null
      let isUrgentDate = false

      if (rule.dueDate) {
        const sourceDate =
          rule.dueDate.from === 'lastDayWorked'
            ? parseLocalDate(intake.lastDayWorked)
            : rule.dueDate.from === 'determinationDate'
              ? parseLocalDate(intake.determinationDate)
              : today

        if (sourceDate) {
          const rawTarget = addDays(sourceDate, rule.dueDate.offsetDays)
          const { date: target, adjusted } = adjustForWeekend(rawTarget)
          computedDueDate = formatCompactDate(target)
          const daysLeft = daysBetween(today, target)
          isUrgentDate = daysLeft <= 7
          computedDueLabel = `${rule.dueDate.label}: ${computedDueDate}${adjusted ? ' (next biz day)' : ''}`
        }
      }

      const { appliesWhen: _applies, dueDate: _due, ...rest } = rule
      return {
        ...rest,
        computedDueDate,
        computedDueLabel,
        isUrgentDate,
      }
    })
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])

  const eligibilityFlags = statePack.eligibilityFlags
    .filter((flag) => flag.appliesWhen(ctx))
    .map(({ appliesWhen: _a, ...rest }) => rest)

  const documents = statePack.documentRules
    .filter((doc) => doc.appliesWhen(ctx))
    .map(({ appliesWhen: _a, ...rest }) => rest)

  const timeline = buildTimeline(ctx, statePack)
  const phoneKit = buildPhoneKit(ctx, statePack)

  return {
    statePack,
    routing,
    baseYear,
    actions,
    eligibilityFlags,
    documents,
    timeline,
    phoneKit,
    generatedAt: today.toISOString(),
  }
}
