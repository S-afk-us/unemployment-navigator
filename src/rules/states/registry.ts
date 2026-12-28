import type { StateCode } from '../../types/claim'
import type { ActionRule, DocumentRule, EligibilityFlagRule, StateRulePack } from '../schema'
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
  notes: string
}): StateRulePack {
  const genericActions: ActionRule[] = [
    {
      id: `${config.code.toLowerCase()}-file-online`,
      category: 'file_online',
      priority: 'critical',
      title: `File your initial unemployment claim with ${config.name}`,
      summary: `Apply directly on the official ${config.agencyShortName} portal. Because full ${config.name}-specific rules are still being added to ClaimPath, double-check local deadlines on the official site.`,
      whyItMatters:
        'Unemployment eligibility, base-year calculations, and filing windows are set by the state where you file.',
      timingLabel: 'Do first — this week',
      dueDate: { from: 'today', offsetDays: 2, label: 'Target filing date' },
      officialLink: {
        label: `Open ${config.portalName}`,
        url: config.officialPortalUrl,
      },
      substeps: [
        'Gather your ID, Social Security Number (enter on the official .gov site only), and 18 months of employer details.',
        'If you also worked in PA or another state, list every employer so wages can be transferred if you request a Combined Wage Claim.',
        'Save your confirmation number and watch your portal messages/mail closely for determination notices and appeal deadlines.',
      ],
      appliesWhen: () => true,
    },
    {
      id: `${config.code.toLowerCase()}-weekly-cert`,
      category: 'certification',
      priority: 'critical',
      title: `Submit ${config.certificationCadence ?? 'weekly'} benefit certifications on time`,
      summary: `Keep certifying every ${config.certificationCadence === 'biweekly' ? 'two weeks' : 'week'} on the official ${config.name} portal even while your claim is pending.`,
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
      id: `${config.code.toLowerCase()}-check-appeal-and-worksearch`,
      category: 'follow_up_appeal',
      priority: 'high',
      title: `Confirm ${config.name} work-search, registration & appeal deadlines`,
      summary:
        'Every state has its own work-search quotas, workforce registration window, and appeal deadline (often 10–30 calendar days from mailing date).',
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
      title: `${config.name} is currently in Multi-State Routing Mode`,
      detail: `${config.notes} Full state-specific forms, severance formulas, and phone scripts are currently live for Pennsylvania (PA) — this architecture is ready for ${config.name}’s complete rulepack next.`,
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
      appliesWhen: () => true,
    },
    {
      id: `${config.code.toLowerCase()}-doc-employers`,
      label: 'Last 18 months of employer names, addresses, FEINs & exact dates',
      whyNeeded: 'Needed to locate payroll accounts across states.',
      whereToFind: 'W-2 forms, pay stubs, offer letters.',
      requirement: 'essential',
      appliesWhen: () => true,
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
    baseYearRuleSummary:
      'Most states use the first 4 of the last 5 completed calendar quarters (some also offer an Alternate Base Year).',
    lastVerifiedDate: '2026-12',
    reviewerNote: config.notes,
    expansionNotes: `Replace makeRoutingOnlyPack('${config.code}', ...) with a dedicated src/rules/states/${config.code}.ts file mirroring PA.ts to unlock full ${config.name} guidance.`,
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
    notes: 'Border state frequently paired with PA commuters (common Combined Wage Claim corridor).',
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
    notes: 'Common interstate/remote-work pair with northeastern Pennsylvania.',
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
    notes: 'Common border-work pair with western Pennsylvania.',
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
    notes: 'Common border-work pair with southeastern Pennsylvania.',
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
    notes: 'Common commuter/remote pair with south-central Pennsylvania.',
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
    notes: 'Common commuter pair with southwestern Pennsylvania.',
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
    notes: 'Frequently included in Mid-Atlantic multi-state remote/CWC claims.',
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
    notes: 'Use the official U.S. Department of Labor CareerOneStop finder to jump directly to the authentic .gov portal for any U.S. state.',
  }),
}

export function getStatePack(code: StateCode): StateRulePack {
  return STATE_REGISTRY[code] ?? STATE_REGISTRY.OTHER
}

export function getStateName(code: StateCode): string {
  return STATE_REGISTRY[code]?.name ?? code
}
