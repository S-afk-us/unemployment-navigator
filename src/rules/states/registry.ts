import { hasDecision, type StateCode } from '../../types/claim'
import type {
  ActionRule,
  DocumentRule,
  EligibilityFlagRule,
  SourceCitation,
  StateRulePack,
} from '../schema'
import { PA_RULE_PACK } from './PA'

function makeRoutingOnlyPack(config: {
  code: StateCode
  name: string
  agencyName: string
  agencyShortName: string
  officialPortalUrl: string
  portalName: string
  helplinePhone?: string
  helplineHours?: string
  workforcePortalName?: string
  workforcePortalUrl?: string
  certificationCadence?: 'weekly' | 'biweekly'
  waitingWeek?: boolean
  /** Calendar days to appeal a determination. Only set this from an official source. */
  appealDays?: number
  appealRollsToBusinessDay?: boolean
  appealSource?: SourceCitation
  extraSources?: SourceCitation[]
}): StateRulePack {
  const place = config.code === 'OTHER' ? 'your state' : config.name
  const appealActionId = `${config.code.toLowerCase()}-file-appeal`
  const genericActions: ActionRule[] = [
    {
      id: `${config.code.toLowerCase()}-file-online`,
      category: 'file_online',
      priority: 'critical',
      title: `File your initial unemployment claim with ${place}`,
      summary: `Apply directly on the official ${config.agencyShortName} portal. We only cover the basics for ${place}, so double-check deadlines on the official site.`,
      whyItMatters:
        'Unemployment eligibility, base-year calculations, and filing windows are set by the state where you file.',
      timingLabel: 'Do first — this week',
      dueDate: { from: 'thisClaimWeek', offsetDays: 2, label: 'Target filing date' },
      officialLink: {
        label: `Open ${config.portalName}`,
        url: config.officialPortalUrl,
      },
      source: config.appealSource,
      substeps: [
        'Gather your ID, Social Security Number (enter on the official .gov site only), and 18 months of employer details.',
        'If you also worked in PA or another state, list every employer so wages can be transferred if you request a Combined Wage Claim.',
        'Save your confirmation number and watch your portal messages/mail closely for determination notices and appeal deadlines.',
      ],
      appliesWhen: ({ intake }) => intake.claimStage === 'not_yet',
    },
    {
      id: `${config.code.toLowerCase()}-reopen-claim`,
      category: 'file_online',
      priority: 'critical',
      title: `Reopen your existing claim with ${place}`,
      summary: `Sign in to your existing ${config.agencyShortName} account to reopen your claim or report a new job separation. Don’t start over with a second account.`,
      whyItMatters:
        'Weeks usually count only from when you reopen, so waiting can cost you benefits. If your benefit year has ended, you will need a new initial claim instead.',
      timingLabel: 'Do first — this week',
      dueDate: { from: 'thisClaimWeek', offsetDays: 2, label: 'Target reopen date' },
      officialLink: {
        label: `Open ${config.portalName}`,
        url: config.officialPortalUrl,
      },
      appliesWhen: ({ intake }) => intake.claimStage === 'reopen_or_additional',
    },
    {
      id: appealActionId,
      category: 'follow_up_appeal',
      priority: 'critical',
      title: `Disagree with the decision? Appeal to ${place} before your deadline`,
      summary: config.appealDays
        ? `${config.name} generally allows ${config.appealDays} calendar days to appeal a determination. If your notice prints a different deadline, follow the notice.`
        : `We don’t have a verified appeal window for ${place}. Use the deadline printed on your determination notice.`,
      whyItMatters:
        'Appeal deadlines are strict, and some states allow as few as 8 days. A late appeal can make the decision final.',
      timingLabel: 'Check the deadline on your notice today',
      dueDate: config.appealDays
        ? {
            from: 'determinationDate',
            offsetDays: config.appealDays,
            label: `${config.appealDays}-day appeal deadline`,
            isDeadline: true,
          }
        : undefined,
      officialLink: {
        label: `Open ${config.portalName}`,
        url: config.officialPortalUrl,
      },
      source: config.appealSource,
      substeps: [
        'Find the mailing or determination date and the appeal instructions on your notice.',
        'Send your appeal the way the notice describes, and keep proof of the date you sent it.',
        'Keep certifying for benefits while you wait for a hearing or decision.',
      ],
      appliesWhen: ({ intake }) => hasDecision(intake.claimStage),
    },
    {
      id: `${config.code.toLowerCase()}-weekly-cert`,
      category: 'certification',
      priority: 'critical',
      title: `Submit ${config.certificationCadence ?? 'weekly'} benefit certifications on time`,
      summary: `Keep certifying every ${config.certificationCadence === 'biweekly' ? 'two weeks' : 'week'} on the official site for ${place} even while your claim is pending.`,
      whyItMatters:
        'Skipping certification weeks while waiting for approval is one of the most common reasons people miss out on retroactive payments.',
      timingLabel:
        config.certificationCadence === 'biweekly' ? 'Every 2 weeks' : 'Every week going forward',
      officialLink: {
        label: `Certify on ${config.portalName}`,
        url: config.officialPortalUrl,
      },
      appliesWhen: () => true,
    },
    {
      id: `${config.code.toLowerCase()}-check-rules`,
      category: 'follow_up_appeal',
      priority: 'high',
      title: `Confirm the work-search & registration rules for ${place}`,
      summary:
        'Every state has its own work-search quotas and workforce registration window, and its own deadline to appeal each decision.',
      whyItMatters:
        'State deadlines are strictly enforced — write down the exact dates printed on your confirmation and monetary determination.',
      timingLabel: 'Immediately after filing',
      appliesWhen: () => true,
    },
  ]

  const genericFlags: EligibilityFlagRule[] = [
    {
      id: `${config.code.toLowerCase()}-routing-only-notice`,
      severity: 'info',
      title: `We only cover the basics for ${place}`,
      detail: `Our full step-by-step guide is for Pennsylvania. For ${place}, use the official site to check which forms you need and how severance, work searches, and registration work.`,
      tip: `Verify exact work-search rules and appeal deadlines directly on ${config.portalName}.`,
      appliesWhen: () => true,
    },
  ]

  const genericDocs: DocumentRule[] = [
    {
      id: `${config.code.toLowerCase()}-doc-id`,
      label: 'Government-issued photo ID & SSN (enter on official .gov site only)',
      whyNeeded: 'Identity verification and wage lookup.',
      whereToFind: 'Driver’s license / state ID and Social Security card.',
      requirement: 'essential',
      appliesWhen: ({ intake }) => !hasDecision(intake.claimStage),
    },
    {
      id: `${config.code.toLowerCase()}-doc-employers`,
      label: 'Last 18 months of employer names, addresses, FEINs & exact dates',
      whyNeeded: 'Needed to locate payroll accounts across states.',
      whereToFind: 'W-2 forms, pay stubs, offer letters.',
      requirement: 'essential',
      appliesWhen: ({ intake }) => !hasDecision(intake.claimStage),
    },
    {
      id: `${config.code.toLowerCase()}-doc-notice`,
      label: 'Your decision notice & its envelope',
      whyNeeded: 'Shows the date your appeal deadline is counted from, and how to appeal.',
      whereToFind: 'Your mail or your online claim account.',
      requirement: 'essential',
      appliesWhen: ({ intake }) => hasDecision(intake.claimStage),
    },
    {
      id: `${config.code.toLowerCase()}-doc-evidence`,
      label: 'Proof of your side: emails, warnings, pay stubs, or doctor’s notes',
      whyNeeded: 'Supports your appeal if you disagree with the decision.',
      whereToFind: 'Personal email, phone screenshots, and your own records.',
      requirement: 'if_applicable',
      appliesWhen: ({ intake }) => hasDecision(intake.claimStage),
    },
  ]

  return {
    code: config.code,
    name: config.name,
    coverage: 'routing_only',
    agencyName: config.agencyName,
    agencyShortName: config.agencyShortName,
    officialPortalUrl: config.officialPortalUrl,
    portalName: config.portalName,
    helplinePhone: config.helplinePhone,
    helplineHours: config.helplineHours,
    workforcePortalName: config.workforcePortalName,
    workforcePortalUrl: config.workforcePortalUrl,
    waitingWeek: config.waitingWeek ?? true,
    certificationCadence: config.certificationCadence ?? 'weekly',
    appealDays: config.appealDays,
    appealRollsToBusinessDay: config.appealRollsToBusinessDay,
    timelineActionIds: { appeal: appealActionId },
    baseYearRuleSummary:
      'Most states use the first 4 of the last 5 completed calendar quarters (some also offer an Alternate Base Year).',
    lastVerifiedDate: '2026-12',
    sources: [
      {
        label: `${config.agencyName} — Official Portal`,
        url: config.officialPortalUrl,
        verifiedDate: '2026-12',
        topic: 'Official filing portal',
      },
      ...(config.appealSource ? [config.appealSource] : []),
      ...(config.extraSources ?? []),
    ],
    actionRules: genericActions,
    eligibilityFlags: genericFlags,
    documentRules: genericDocs,
  }
}

export const STATE_OPTIONS: Array<{ code: StateCode; name: string; fullRules: boolean }> = [
  { code: 'PA', name: 'Pennsylvania', fullRules: true },
  { code: 'NJ', name: 'New Jersey', fullRules: false },
  { code: 'NY', name: 'New York', fullRules: false },
  { code: 'OH', name: 'Ohio', fullRules: false },
  { code: 'DE', name: 'Delaware', fullRules: false },
  { code: 'MD', name: 'Maryland', fullRules: false },
  { code: 'WV', name: 'West Virginia', fullRules: false },
  { code: 'VA', name: 'Virginia', fullRules: false },
  { code: 'OTHER', name: 'Another U.S. State / Territory', fullRules: false },
]

export const STATE_REGISTRY: Record<StateCode, StateRulePack> = {
  PA: PA_RULE_PACK,
  NJ: makeRoutingOnlyPack({
    code: 'NJ',
    name: 'New Jersey',
    agencyName: 'New Jersey Division of Unemployment Insurance',
    agencyShortName: 'NJ UI',
    officialPortalUrl: 'https://myunemployment.nj.gov/',
    portalName: 'NJ MyUnemployment Portal',
    certificationCadence: 'weekly',
    waitingWeek: false,
    // https://nj.gov/labor/myunemployment/appeals/claimant/ (checked 2026-12-28)
    appealDays: 21,
    appealRollsToBusinessDay: true,
    appealSource: {
      label: 'NJ Dept. of Labor — Unemployment Appeals',
      url: 'https://nj.gov/labor/myunemployment/appeals/claimant/',
      verifiedDate: '2026-12',
      topic: 'Appeal deadline',
    },
  }),
  NY: makeRoutingOnlyPack({
    code: 'NY',
    name: 'New York',
    agencyName: 'New York State Department of Labor',
    agencyShortName: 'NYSDOL',
    officialPortalUrl: 'https://dol.ny.gov/unemployment-insurance-services',
    portalName: 'NYSDOL Unemployment Services',
    certificationCadence: 'weekly',
    waitingWeek: true,
    // appealDays left out: not yet confirmed from an official New York page.
  }),
  OH: makeRoutingOnlyPack({
    code: 'OH',
    name: 'Ohio',
    agencyName: 'Ohio Department of Job and Family Services (ODJFS)',
    agencyShortName: 'ODJFS',
    officialPortalUrl: 'https://unemployment.ohio.gov',
    portalName: 'Ohio Unemployment Portal',
    certificationCadence: 'weekly',
    waitingWeek: true,
    // Ohio Rev. Code 4141.281(A) (checked 2026-12-28)
    appealDays: 21,
    appealSource: {
      label: 'Ohio Revised Code § 4141.281 (Appeals)',
      url: 'https://codes.ohio.gov/ohio-revised-code/section-4141.281',
      verifiedDate: '2026-12',
      topic: 'Appeal deadline',
    },
  }),
  DE: makeRoutingOnlyPack({
    code: 'DE',
    name: 'Delaware',
    agencyName: 'Delaware Department of Labor — Division of Unemployment Insurance',
    agencyShortName: 'Delaware UI',
    officialPortalUrl: 'https://labor.delaware.gov/divisions/unemployment-insurance/',
    portalName: 'Delaware Unemployment Insurance',
    certificationCadence: 'weekly',
    waitingWeek: true,
    // 19 Del. Code 3318(b) (checked 2026-12-28)
    appealDays: 15,
    appealSource: {
      label: '19 Delaware Code § 3318(b) (Appeals)',
      url: 'https://delcode.delaware.gov/title19/c033/sc02/index.html',
      verifiedDate: '2026-12',
      topic: 'Appeal deadline',
    },
  }),
  MD: makeRoutingOnlyPack({
    code: 'MD',
    name: 'Maryland',
    agencyName: 'Maryland Department of Labor — BEACON Portal',
    agencyShortName: 'MD BEACON',
    officialPortalUrl: 'https://unemployment.maryland.gov/',
    portalName: 'Maryland BEACON Portal',
    certificationCadence: 'weekly',
    waitingWeek: false,
    // https://labor.maryland.gov/uiappeals/ (checked 2026-12-28)
    appealDays: 15,
    appealSource: {
      label: 'Maryland Dept. of Labor — UI Appeals',
      url: 'https://labor.maryland.gov/uiappeals/',
      verifiedDate: '2026-12',
      topic: 'Appeal deadline',
    },
  }),
  WV: makeRoutingOnlyPack({
    code: 'WV',
    name: 'West Virginia',
    agencyName: 'WorkForce West Virginia',
    agencyShortName: 'WorkForce WV',
    officialPortalUrl: 'https://workforcewv.org/',
    portalName: 'WorkForce WV Portal',
    certificationCadence: 'weekly',
    waitingWeek: true,
    // W. Va. Code 21A-7-8 (checked 2026-12-28)
    appealDays: 8,
    appealSource: {
      label: 'West Virginia Code § 21A-7-8 (Appeals)',
      url: 'https://code.wvlegislature.gov/21A-7-8/',
      verifiedDate: '2026-12',
      topic: 'Appeal deadline',
    },
  }),
  VA: makeRoutingOnlyPack({
    code: 'VA',
    name: 'Virginia',
    agencyName: 'Virginia Employment Commission (VEC)',
    agencyShortName: 'Virginia VEC',
    officialPortalUrl: 'https://www.vec.virginia.gov/',
    portalName: 'Virginia Employment Commission',
    certificationCadence: 'weekly',
    waitingWeek: true,
    // Va. Code 60.2-619 (checked 2026-12-28)
    appealDays: 30,
    appealSource: {
      label: 'Code of Virginia § 60.2-619 (Appeals)',
      url: 'https://law.lis.virginia.gov/vacode/title60.2/chapter6/section60.2-619/',
      verifiedDate: '2026-12',
      topic: 'Appeal deadline',
    },
  }),
  OTHER: makeRoutingOnlyPack({
    code: 'OTHER',
    name: 'Your Work State',
    agencyName: 'State Unemployment Insurance Agency (via CareerOneStop Finder)',
    agencyShortName: 'State UI Agency',
    officialPortalUrl: 'https://www.careeronestop.org/LocalHelp/UnemploymentBenefits/find-unemployment-benefits.aspx',
    portalName: 'U.S. DOL CareerOneStop Official State Finder',
    certificationCadence: 'weekly',
    waitingWeek: true,
  }),
}

export function getStatePack(code: StateCode): StateRulePack {
  return STATE_REGISTRY[code] ?? STATE_REGISTRY.OTHER
}

export function getStateName(code: StateCode): string {
  return STATE_REGISTRY[code]?.name ?? code
}
