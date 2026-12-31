import { hasDecision, type StateCode } from '../../types/claim'
import type {
  ActionRule,
  DocumentRule,
  EligibilityFlagRule,
  ServiceAlert,
  SourceCitation,
  StateRulePack,
  Trouble,
} from '../schema'
import { LEGAL_AID, STATE_LAW_COMPARISON } from './commonSources'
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
  /** Where people certify, if it isn't the official portal. */
  certificationUrl?: string
  certificationCadence?: 'weekly' | 'biweekly'
  waitingWeek?: boolean
  /** Calendar days to appeal a determination. Only set this from an official source. */
  appealDays?: number
  appealRollsToBusinessDay?: boolean
  appealSource?: SourceCitation
  /** Anything else to know about the appeal window. */
  appealNote?: string
  extraSources?: SourceCitation[]
  serviceAlert?: ServiceAlert
}): StateRulePack {
  const place = config.code === 'OTHER' ? 'your state' : config.name
  const appealActionId = `${config.code.toLowerCase()}-file-appeal`
  const agency = config.agencyShortName
  const portalSource: SourceCitation = {
    label: `${config.agencyName} — Official Portal`,
    url: config.officialPortalUrl,
    verifiedDate: '2026-12',
    topic: 'Official filing portal',
  }
  // We haven't checked these states' rules, so this has to be true anywhere.
  const cantSignIn: Trouble = {
    problem: 'You can’t sign in, or can’t prove who you are',
    fix: `Use the reset or help link on the official site. Don’t make a second account, because that can hold up your claim. If you’re still stuck, contact ${agency}.`,
  }
  const legalHelp: Trouble = {
    problem: 'You don’t want to do this alone',
    fix: 'Free or low-cost legal help is available in many areas, often based on income. Start at usa.gov/legal-aid. Send your appeal first, because the deadline doesn’t wait for a lawyer.',
    source: LEGAL_AID,
  }
  const troubles = {
    fileOnline: [
      cantSignIn,
      {
        problem: 'You missed the week you meant to apply',
        fix: `Apply today. Then ask ${agency} if your claim can start from the earlier week. Have your reason ready, with anything that proves it. Each state decides which reasons count.`,
      },
      {
        problem: 'A job or some wages are missing',
        fix: 'You’ll get a notice that lists your wages. Check it against your pay stubs and W-2s. If something is missing, follow the instructions on the notice before its deadline.',
      },
    ],
    reopen: [
      cantSignIn,
      {
        problem: 'The website won’t let you reopen',
        fix: `Your benefit year may have ended. If it has, file a new claim. If it hasn’t, contact ${agency} this week, so you don’t lose the week.`,
      },
      {
        problem: 'You waited too long to reopen',
        fix: `Reopen today anyway. Then ask ${agency} if the weeks you missed can still count, and explain why you were late.`,
      },
    ],
    appeal: [
      {
        problem: 'You missed the deadline',
        fix: 'Appeal today anyway, and say why it’s late. Some states accept a late appeal if you had a good reason. Send anything that proves yours.',
      },
      {
        problem: 'You missed your hearing',
        fix: 'Contact the office on your hearing notice today. Say why you missed it, and ask how to reopen the hearing.',
      },
      legalHelp,
    ],
    weeklyCertification: [
      {
        problem: `You missed a ${config.certificationCadence === 'biweekly' ? 'certification' : 'week'}`,
        fix: `Sign in now, and file it late if the site lets you. If it doesn’t, ask ${agency} what to do. Then keep filing on time, because one missed week can close a claim.`,
      },
      {
        problem: 'You gave a wrong answer or left out pay',
        fix: `Tell ${agency} right away which week it was and what the right answer is. It’s much better to tell them than to have them find it.`,
      },
      {
        problem: 'You filed, but no money came',
        fix: `Check your messages and mail for something ${agency} needs from you. Check that your bank details and mailing address are right too. If you don’t see a problem, contact them.`,
      },
    ],
    checkRules: [
      {
        problem: 'You missed a job search or sign-up deadline',
        fix: `Do it today, then tell ${agency}. Answer honestly when you certify, even if it costs you a week. If you’re denied and disagree, appeal by the deadline on the notice.`,
      },
      {
        problem: 'Your letter and the website don’t match',
        fix: `Your letter is about your claim, so go by the dates on it, and ask ${agency} which one is right.`,
      },
    ],
  } satisfies Record<string, Trouble[]>
  const every = { weekly: 'every week', biweekly: 'every two weeks', unknown: 'on schedule' }[
    config.certificationCadence ?? 'unknown'
  ]
  const fileOnline: ActionRule[] = config.serviceAlert?.newClaimsPaused
    ? [
        {
          id: `${config.code.toLowerCase()}-file-online`,
          category: 'file_online',
          priority: 'critical',
          title: `Find out when you can file a new claim with ${place}`,
          summary: `${config.name} wasn’t taking new claims when we last checked. Look at the official page first. If it’s taking them again, apply right away.`,
          whyItMatters:
            'The state says it will help people file once it can, and that you’ll get all the benefits you qualify for.',
          timingLabel: 'Check every few days',
          officialLink: { label: 'See the latest update', url: config.serviceAlert.source.url },
          source: config.serviceAlert.source,
          substeps: [
            'Write down your last day of work and the date you first tried to file. You may need them to ask for an earlier start date.',
            'Gather your ID, Social Security Number (enter on the official .gov site only), and 18 months of employer details, so you’re ready to apply.',
            'Be careful with calls, texts, or websites that offer to file for you while the system is down.',
          ],
          troubles: troubles.fileOnline,
          appliesWhen: ({ intake }) => intake.claimStage === 'not_yet',
        },
      ]
    : [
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
          source: portalSource,
          substeps: [
            'Gather your ID, Social Security Number (enter on the official .gov site only), and 18 months of employer details.',
            'If you also worked in PA or another state, list every employer so wages can be transferred if you request a Combined Wage Claim.',
            'Save your confirmation number and watch your portal messages/mail closely for determination notices and appeal deadlines.',
          ],
          troubles: troubles.fileOnline,
          appliesWhen: ({ intake }) => intake.claimStage === 'not_yet',
        },
      ]
  const genericActions: ActionRule[] = [
    ...fileOnline,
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
      troubles: troubles.reopen,
      appliesWhen: ({ intake }) => intake.claimStage === 'reopen_or_additional',
    },
    {
      id: appealActionId,
      category: 'follow_up_appeal',
      priority: 'critical',
      title: `Disagree with the decision? Appeal to ${place} before your deadline`,
      summary: config.appealDays
        ? `${config.name} generally allows ${config.appealDays} calendar days to appeal a determination. If your notice prints a different deadline, follow the notice.${config.appealNote ? ` ${config.appealNote}` : ''}`
        : `We don’t have a verified appeal window for ${place}. Use the deadline printed on your determination notice.`,
      whyItMatters: `Appeal deadlines are strict, and a late appeal can make the decision final.${
        config.appealDays ? '' : ' West Virginia, for example, allows only 8 days.'
      }`,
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
      troubles: troubles.appeal,
      appliesWhen: ({ intake }) => hasDecision(intake.claimStage),
    },
    {
      id: `${config.code.toLowerCase()}-weekly-cert`,
      category: 'certification',
      priority: 'critical',
      title: `Submit your ${config.certificationCadence ? `${config.certificationCadence} ` : ''}benefit certifications on time`,
      summary: `Keep certifying ${every} on the official site for ${place} even while your claim is pending.`,
      whyItMatters:
        'If your claim is approved later, you’re usually only paid for the weeks you certified for.',
      timingLabel: config.certificationCadence
        ? `${every[0].toUpperCase()}${every.slice(1)}`
        : 'On your state’s schedule',
      officialLink: {
        label: `Certify on ${config.portalName}`,
        url: config.certificationUrl ?? config.officialPortalUrl,
      },
      troubles: troubles.weeklyCertification,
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
      troubles: troubles.checkRules,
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
    waitingWeek: config.waitingWeek,
    certificationCadence: config.certificationCadence,
    serviceAlert: config.serviceAlert,
    appealDays: config.appealDays,
    appealRollsToBusinessDay: config.appealRollsToBusinessDay,
    timelineActionIds: { appeal: appealActionId },
    baseYearRuleSummary:
      'Most states use the first 4 of the last 5 completed calendar quarters (some also offer an Alternate Base Year).',
    lastVerifiedDate: '2026-12',
    sources: [
      portalSource,
      ...(config.serviceAlert ? [config.serviceAlert.source] : []),
      ...(config.appealSource ? [config.appealSource] : []),
      ...(config.extraSources ?? []),
      LEGAL_AID,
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
    extraSources: [STATE_LAW_COMPARISON],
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
    // https://dol.ny.gov/services/ui/hearing (checked 2026-12-30)
    appealDays: 30,
    appealNote: 'New York calls this “requesting a hearing.”',
    appealSource: {
      label: 'NYSDOL — Request a Hearing',
      url: 'https://dol.ny.gov/services/ui/hearing',
      verifiedDate: '2026-12',
      topic: 'Appeal deadline',
    },
    extraSources: [
      {
        label: 'NYSDOL — After You Apply',
        url: 'https://dol.ny.gov/services/ui/pfg',
        verifiedDate: '2026-12',
        topic: 'Waiting week',
      },
    ],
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
    // Ohio Rev. Code 4141.281(A), which also moves weekend and holiday deadlines (checked 2026-12-30)
    appealDays: 21,
    appealRollsToBusinessDay: true,
    appealSource: {
      label: 'Ohio Revised Code § 4141.281 (Appeals)',
      url: 'https://codes.ohio.gov/ohio-revised-code/section-4141.281',
      verifiedDate: '2026-12',
      topic: 'Appeal deadline',
    },
    extraSources: [
      {
        label: 'Ohio Revised Code § 4141.29 (Eligibility)',
        url: 'https://codes.ohio.gov/ohio-revised-code/section-4141.29',
        verifiedDate: '2026-12',
        topic: 'Waiting week',
      },
    ],
  }),
  DE: makeRoutingOnlyPack({
    code: 'DE',
    name: 'Delaware',
    agencyName: 'Delaware Department of Labor — Division of Unemployment Insurance',
    agencyShortName: 'Delaware UI',
    officialPortalUrl: 'https://labor.delaware.gov/divisions/unemployment-insurance/',
    portalName: 'Delaware Unemployment Insurance',
    certificationCadence: 'weekly',
    // House Bill 168 (2013) ended the waiting week for benefit years starting in 2017 or later. The
    // U.S. Dept. of Labor's 2023 table agrees. Delaware's PDF FAQ still has one, but it's from 2014.
    waitingWeek: false,
    // 19 Del. Code 3318(b), which changed it from 10 days in October 2023 (checked 2026-12-30)
    appealDays: 15,
    appealNote:
      'One of Delaware’s own FAQ pages still says 10 days, which used to be the rule, so send it within 10 days if you can.',
    appealSource: {
      label: '19 Delaware Code § 3318(b) (Appeals)',
      url: 'https://delcode.delaware.gov/title19/c033/sc02/index.html',
      verifiedDate: '2026-12',
      topic: 'Appeal deadline',
    },
    extraSources: [
      {
        label: 'Delaware General Assembly — House Bill 168',
        url: 'https://legis.delaware.gov/BillDetail/23138',
        verifiedDate: '2026-12',
        topic: 'Waiting week',
      },
    ],
  }),
  MD: makeRoutingOnlyPack({
    code: 'MD',
    name: 'Maryland',
    agencyName: 'Maryland Division of Unemployment Insurance',
    agencyShortName: 'Maryland UI',
    officialPortalUrl: 'https://labor.maryland.gov/unemployment-insurance/',
    portalName: 'Maryland Unemployment Insurance',
    certificationUrl: 'https://unemployment.maryland.gov/',
    // Checked 2026-12-30, when Maryland had last updated its page on Dec 26. Take this out once new
    // claims are open again.
    serviceAlert: {
      title: 'Maryland’s unemployment system is offline',
      detail:
        'When we last checked, on Dec 30, 2026, Maryland wasn’t taking new claims because of a cybersecurity incident. If you already have a claim, you can still certify at unemployment.maryland.gov, Monday to Friday from 7 AM to 7 PM, or by calling 667-207-6520. Payments may take longer than usual. To reopen a claim, call and ask what to do.',
      source: {
        label: 'Maryland Dept. of Labor — BEACON Cybersecurity FAQs',
        url: 'https://labor.maryland.gov/unemployment-insurance/beacon-cybersecurity-faqs.shtml',
        verifiedDate: '2026-12',
        topic: 'System outage',
      },
      newClaimsPaused: true,
    },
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
    extraSources: [STATE_LAW_COMPARISON],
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
    extraSources: [
      {
        label: 'West Virginia Code § 21A-6-1 (Eligibility)',
        url: 'https://code.wvlegislature.gov/21A-6-1/',
        verifiedDate: '2026-12',
        topic: 'Waiting week',
      },
    ],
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
    extraSources: [
      {
        label: 'Code of Virginia § 60.2-612 (Eligibility)',
        url: 'https://law.lis.virginia.gov/vacode/title60.2/chapter6/section60.2-612/',
        verifiedDate: '2026-12',
        topic: 'Waiting week',
      },
    ],
  }),
  OTHER: makeRoutingOnlyPack({
    code: 'OTHER',
    name: 'Your Work State',
    agencyName: 'State Unemployment Insurance Agency (via CareerOneStop Finder)',
    agencyShortName: 'State UI Agency',
    officialPortalUrl: 'https://www.careeronestop.org/LocalHelp/UnemploymentBenefits/find-unemployment-benefits.aspx',
    portalName: 'U.S. DOL CareerOneStop Official State Finder',
    // The waiting week and how often people certify depend on the state, so we leave them out.
  }),
}

export function getStatePack(code: StateCode): StateRulePack {
  return STATE_REGISTRY[code] ?? STATE_REGISTRY.OTHER
}

export function getStateName(code: StateCode): string {
  return STATE_REGISTRY[code]?.name ?? code
}
