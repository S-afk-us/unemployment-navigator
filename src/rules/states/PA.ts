import { hasDecision, isDischargeReason } from '../../types/claim'
import type { EvaluationContext, SeveranceThreshold, SourceCitation, StateRulePack } from '../schema'

const PA_SOURCES = {
  contact: {
    label: 'PA L&I — Contact Unemployment Compensation',
    url: 'https://www.pa.gov/agencies/dli/contact-the-pennsylvania-department-of-labor---industry/contact-unemployment-compensation.html',
    verifiedDate: '2026-12',
    topic: 'Contact & phone lines',
  },
  apply: {
    label: 'PA.gov — Apply for Unemployment Compensation Benefits',
    url: 'https://www.pa.gov/services/dli/apply-for-unemployment-compensation-benefits.html',
    verifiedDate: '2026-12',
    topic: 'Filing & language services',
  },
  weeklyCert: {
    label: 'PA.gov — File a Weekly UC Certification',
    url: 'https://www.pa.gov/services/dli/file-a-weekly-unemployment-compensation-certification.html',
    verifiedDate: '2026-12',
    topic: 'Weekly certifications',
  },
  severance: {
    label: 'PA L&I — Severance & Pension Pay Deductions FAQs',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/using-the-uc-system/claimant-faqs/severance-pension-pay-deductions-faqs.html',
    verifiedDate: '2026-12',
    topic: 'Severance & pension rules',
  },
  overview: {
    label: 'PA L&I — Unemployment Compensation Programs & Handbook',
    url: 'https://www.pa.gov/agencies/dli/programs-services/unemployment',
    verifiedDate: '2026-12',
    topic: 'Eligibility, appeals & overpayments',
  },
  vacation: {
    label: 'PA L&I — UC Benefits & Vacation/PTO Rules',
    url: 'https://www.pa.gov/agencies/dli/programs-services/unemployment/for-employers/uc-benefits',
    verifiedDate: '2026-12',
    topic: 'Vacation / PTO payouts',
  },
  creditWeeks: {
    label: 'PA UC — Credit Weeks Definition',
    url: 'https://uc.pa.gov/faq/Employer/Pages/Credit-Weeks.aspx',
    verifiedDate: '2026-12',
    topic: 'Base year & credit weeks',
  },
  careerLink: {
    label: 'PA CareerLink® — Official Workforce Portal',
    url: 'https://www.pacareerlink.pa.gov',
    verifiedDate: '2026-12',
    topic: 'Work-search & 30-day registration',
  },
  dolLocalization: {
    label: 'U.S. Dept. of Labor — UIPL 20-04 (Where to File)',
    url: 'https://www.dol.gov/agencies/eta/advisories/unemployment-insurance-program-letter-no-20-04',
    verifiedDate: '2026-12',
    topic: 'Interstate & remote-work rules',
  },
} satisfies Record<string, SourceCitation>

// Contact numbers. Source, checked 2026-12-28:
// https://www.pa.gov/agencies/dli/contact-the-pennsylvania-department-of-labor---industry/contact-unemployment-compensation.html
const HELPLINE = '1-888-313-7284'
const PAT_LINE = '1-888-255-4728'
const VIRTUAL_ASSISTANT = '1-833-755-0882'
const SPANISH_CERTIFICATION_LINE = '1-877-888-8104'

/**
 * Severance above 40% of PA's average annual wage is deducted. PA resets the figure every
 * January, so ADD A ROW EACH YEAR. `from` is the Sunday the new benefit years start.
 * Source, checked 2026-12-28:
 * https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/using-the-uc-system/claimant-faqs/severance-pension-pay-deductions-faqs.html
 */
const SEVERANCE_THRESHOLDS = [
  { from: new Date(2026, 0, 4), amount: 28153.63 },
  { from: new Date(2027, 0, 3), amount: 29053.44 },
]

function getSeveranceThreshold(claimEffectiveDate: Date): SeveranceThreshold {
  const latest = SEVERANCE_THRESHOLDS[SEVERANCE_THRESHOLDS.length - 1]
  const match = SEVERANCE_THRESHOLDS.filter((t) => t.from <= claimEffectiveDate).pop()
  return {
    amount: (match ?? SEVERANCE_THRESHOLDS[0]).amount,
    isOutdated: !match || claimEffectiveDate.getFullYear() > latest.from.getFullYear(),
  }
}

/** Paperwork for filing a claim, which stops mattering once PA has made a decision. */
function beforeDecision({ intake }: EvaluationContext): boolean {
  return !hasDecision(intake.claimStage)
}

export const PA_RULE_PACK: StateRulePack = {
  code: 'PA',
  name: 'Pennsylvania',
  coverage: 'full',
  agencyName: 'PA Department of Labor & Industry — Unemployment Compensation (UC)',
  agencyShortName: 'PA UC',
  officialPortalUrl: 'https://benefits.uc.pa.gov',
  portalName: 'PA UC Benefits Portal',
  handbookUrl: 'https://www.pa.gov/agencies/dli/programs-services/unemployment',
  helplinePhone: HELPLINE,
  helplineHours: 'Mon–Fri, 8:00 AM – 4:00 PM ET',
  automatedPhoneLabel: 'PAT (Pennsylvania Automated Telephone) — Weekly Certifications',
  automatedPhone: `${PAT_LINE} (24/7 automated line)`,
  virtualAssistantPhone: VIRTUAL_ASSISTANT,
  spanishCertificationPhone: SPANISH_CERTIFICATION_LINE,
  workforcePortalName: 'PA CareerLink®',
  workforcePortalUrl: 'https://www.pacareerlink.pa.gov',
  waitingWeek: true,
  certificationCadence: 'weekly',
  appealDays: 21,
  appealRollsToBusinessDay: true,
  boardAppealDays: 21,
  courtAppealDays: 30,
  workforceRegistrationDays: 30,
  // https://www.pa.gov/services/dli/file-a-weekly-unemployment-compensation-certification.html
  firstCertification: 'second_sunday_after_filing',
  workSearchStartWeek: 3,
  timelineActionIds: {
    registration: 'pa-register-careerlink',
    appeal: 'pa-appeal-deadline-21',
  },
  getSeveranceThreshold,
  workSearchSummary:
    'Starting week 3 of your claim, complete 2 job applications + 1 work search activity per week (reduced if working part-time; waived with a written recall date). Keep records for 2 years.',
  severanceSummary:
    'Only severance above Pennsylvania’s annual threshold (40% of the statewide average annual wage) is deducted week-by-week. Still file right away so your claim year starts.',
  baseYearRuleSummary:
    'First 4 of the last 5 completed calendar quarters before filing. You generally need at least 18 credit weeks and qualifying base-year wages.',
  lastVerifiedDate: '2026-12',
  sources: Object.values(PA_SOURCES),
  terms: [
    {
      // https://uc.pa.gov/faq/Employer/Pages/Credit-Weeks.aspx
      term: 'Credit week',
      pattern: /credit weeks?/i,
      meaning: 'A Sunday–Saturday week when you earned at least $116.',
    },
    {
      term: 'Fact-finding',
      pattern: /fact-finding/i,
      meaning: 'The agency asks you and your employer what happened before it decides.',
    },
    {
      term: 'Referee',
      pattern: /\breferees?\b/i,
      meaning: 'The official who runs your appeal hearing and decides the result.',
    },
    {
      term: 'Willful misconduct',
      pattern: /willful misconduct/i,
      meaning:
        'Breaking a rule on purpose, or deliberately ignoring standards your employer had a right to expect. It can stop you from getting benefits.',
    },
    {
      term: 'Necessitous and compelling',
      pattern: /necessitous and compelling/i,
      meaning: 'A reason serious enough that a reasonable person would have quit too.',
    },
  ],
  actionRules: [
    // --- FILE ONLINE ---
    {
      id: 'pa-file-initial-online',
      category: 'file_online',
      priority: 'critical',
      title: 'File your initial PA UC claim online',
      summary:
        'Submit your initial application on the official PA UC Benefits Portal right away — even if you are receiving severance or expect a separation review.',
      whyItMatters:
        'PA starts your claim week on the Sunday of the week you apply. Waiting to apply can mean losing weeks of eligibility you cannot backdate easily.',
      timingLabel: 'Do first — this week',
      dueDate: { from: 'thisClaimWeek', offsetDays: 2, label: 'Target filing date' },
      officialLink: {
        label: 'Open PA UC Benefits Portal (benefits.uc.pa.gov)',
        url: 'https://benefits.uc.pa.gov',
      },
      source: PA_SOURCES.apply,
      substeps: [
        'Create or sign in with your PA Keystone ID login on benefits.uc.pa.gov (use an email you check every day).',
        'Have your Social Security Number, driver’s license/state ID, last 18 months of employer names/addresses/dates, and bank routing + account numbers ready to enter on the official state site ONLY.',
        'If you worked for multiple employers or in another state in the last 18 months, report every single one so PA can route wages accurately.',
        'Save your confirmation number and download/print the confirmation PDF before closing the browser.',
      ],
      appliesWhen: ({ intake }) => intake.claimStage === 'not_yet',
    },
    {
      id: 'pa-reopen-or-additional-claim',
      category: 'file_online',
      priority: 'critical',
      title: 'Reopen your existing PA UC claim or file an Additional Claim',
      summary:
        'Sign in to your existing benefits.uc.pa.gov account (do NOT create a new Keystone ID) to reopen an inactive claim or report a new separation inside your current benefit year.',
      whyItMatters:
        'Reopening or filing an additional claim ties back to your active benefit year and avoids duplicate-account delays. Filing this week ensures the current Sunday–Saturday claim week is captured.',
      timingLabel: 'Do first — this week',
      dueDate: { from: 'thisClaimWeek', offsetDays: 2, label: 'Target reopen date' },
      officialLink: {
        label: 'Reopen / File Additional on PA UC Portal',
        url: 'https://benefits.uc.pa.gov',
      },
      substeps: [
        'Check your Benefit Year Ending (BYE) date on your dashboard first — if your benefit year already ended, you’ll need to file a brand-new initial claim instead.',
        'Choose "Reopen Claim" if you stopped filing weekly certifications with no new job separation (e.g., missed weeks or temporary pause).',
        'Choose "Additional Claim" if you went back to work during this benefit year and had a NEW layoff, discharge, quit, or cut in hours.',
        'Have your new employer’s name, address, FEIN, start/last day worked, and gross earnings ready if filing an additional claim.',
        'Save your confirmation number and resume weekly certifications immediately.',
      ],
      appliesWhen: ({ intake }) => intake.claimStage === 'reopen_or_additional',
    },
    {
      id: 'pa-register-careerlink',
      category: 'file_online',
      priority: 'critical',
      title: 'Register and build a profile on PA CareerLink®',
      summary:
        'Create your PA CareerLink® job-seeker account and upload or build a resume within 30 calendar days of filing your initial claim.',
      whyItMatters:
        'Pennsylvania law requires active PA CareerLink® registration. Missing the 30-day deadline can disqualify your benefits for every week past day 30 until you finish registering.',
      timingLabel: 'Within 30 days of filing',
      dueDate: {
        from: 'claimFiled',
        offsetDays: 30,
        label: 'PA CareerLink® registration deadline',
        isDeadline: true,
      },
      officialLink: {
        label: 'Go to PA CareerLink® (pacareerlink.pa.gov)',
        url: 'https://www.pacareerlink.pa.gov',
      },
      source: PA_SOURCES.careerLink,
      substeps: [
        'Live outside PA? If you commute into Pennsylvania for work, register here. If the area where you’ll look for work is outside Pennsylvania, register with that state’s employment service instead, within the same 30 days.',
        'Create an account on pacareerlink.pa.gov using the same legal name and email linked to your UC claim.',
        'Complete the full registration profile — not just creating a login — and post or upload a current resume.',
        'Take a screenshot or print your PA CareerLink® registration confirmation for your records.',
      ],
      appliesWhen: ({ intake }) =>
        intake.claimStage !== 'appealing' && !intake.expectingWrittenRecall,
    },
    {
      id: 'pa-direct-deposit',
      category: 'file_online',
      priority: 'recommended',
      title: 'Set up Direct Deposit (or confirm debit card choice)',
      summary:
        'Choose direct deposit inside your PA UC portal dashboard (Form UC-310) so approved weekly payments arrive faster without waiting for a mailed debit card.',
      whyItMatters:
        'Direct deposit avoids mail delays and card activation steps. Only enter bank routing/account numbers inside the official benefits.uc.pa.gov site.',
      timingLabel: 'Right after initial claim',
      formCode: 'UC-310',
      officialLink: {
        label: 'Manage Payment Method on PA UC Portal',
        url: 'https://benefits.uc.pa.gov',
      },
      substeps: [
        'Sign in to benefits.uc.pa.gov and open Payment Preferences / Direct Deposit.',
        'Double-check your routing and account numbers before submitting — typos delay payments.',
        'Note: payments still only start after eligibility is approved and your unpaid waiting week is cleared.',
      ],
      appliesWhen: ({ intake }) =>
        intake.prefersDirectDeposit !== 'debit_card' && intake.claimStage !== 'appealing',
    },
    {
      id: 'pa-combined-wage-note',
      category: 'file_online',
      priority: 'high',
      title: 'Request Combined Wage Claim (CWC) wage transfer if eligible',
      summary:
        'Because you worked in more than one state in the last 18 months, ask about combining your out-of-state base-year wages into one claim.',
      whyItMatters:
        'Combining wages can help you meet minimum credit-week/wage thresholds or raise your Weekly Benefit Rate compared to filing on just one state’s wages.',
      timingLabel: 'During or right after filing',
      phoneInfo: {
        label: 'PA UC Service Center Helpline',
        number: HELPLINE,
        hours: 'Mon–Fri, 8:00 AM – 4:00 PM ET',
      },
      substeps: [
        'List every state you worked in during the last 18 months (with W-2 employer names and approximate gross earnings).',
        'Ask the portal or UC representative whether a Combined Wage Claim in PA or in another work state produces the strongest claim.',
        'Remember: never file two separate active regular unemployment claims in two states for the same weeks.',
      ],
      appliesWhen: ({ routing }) => routing.recommendCombinedWageClaim,
    },

    // --- FORMS & DOCUMENTS ---
    {
      id: 'pa-review-uc-44f',
      category: 'forms_documents',
      priority: 'high',
      title: 'Check your mailbox & portal for Form UC-44F (Financial Determination)',
      summary:
        'After filing, PA sends Form UC-44F showing your base-year wages, credit weeks, Weekly Benefit Rate, and maximum benefit amount.',
      whyItMatters:
        'Errors in reported wages or missing employers happen frequently (especially with multiple jobs or out-of-state work). You only have 21 calendar days from the mailing date to appeal wrong wage numbers.',
      timingLabel: 'Watch mail & portal (1–2 weeks after filing)',
      dueDate: { from: 'claimFiled', offsetDays: 14, label: 'Expect it by about' },
      formCode: 'UC-44F',
      substeps: [
        'Compare every quarter’s wages against your W-2s and final pay stubs.',
        'Verify your employer name(s) and count of credit weeks (PA generally requires 18+ credit weeks).',
        'If you see an employer notice labeled UC-44FR (Request for Relief from Charges), don’t panic — that is the employer side contesting charges; still answer any follow-up questionnaires promptly.',
        'If any wages are missing or wrong, gather your pay stubs/W-2s and appeal or submit a wage investigation within 21 calendar days.',
      ],
      appliesWhen: ({ intake }) =>
        intake.claimStage === 'not_yet' || intake.claimStage === 'initial_submitted',
    },
    {
      id: 'pa-separation-questionnaire',
      category: 'forms_documents',
      priority: 'high',
      title: 'Prepare your written separation timeline & facts',
      summary:
        'Because your leaving reason isn’t a straightforward lack-of-work layoff, PA UC will likely send a fact-finding questionnaire asking for your side of the story.',
      whyItMatters:
        'Delays and denials often happen when claimants answer questionnaires vaguely, miss the deadline, or leave out dates/supporting proof. Clear, factual, consistent statements make adjudication faster.',
      timingLabel: 'Prepare now before questionnaires arrive',
      formCode: 'Fact-Finding Questionnaire',
      substeps: [
        'Write a short, neutral chronological timeline with exact dates (start date, key incidents/warnings/meetings, last day worked).',
        intakeNoteQuitOrFired(),
        'Save relevant emails, HR messages, schedules, performance reviews, doctor’s notes, or texts — convert them to PDF so you can upload them if requested.',
        'Check your UC portal message center and physical mail every 2–3 days so you don’t miss a fact-finding deadline.',
      ],
      appliesWhen: ({ intake }) =>
        isDischargeReason(intake.separationReason) ||
        [
          'quit_work_conditions',
          'quit_personal',
          'quit_new_job',
          'unsure',
        ].includes(intake.separationReason),
    },
    {
      id: 'pa-handbook-ucp1',
      category: 'forms_documents',
      priority: 'recommended',
      title: 'Save a copy of the PA UC Handbook (Form UCP-1)',
      summary:
        'Download or bookmark the official PA Unemployment Compensation Handbook for rules on partial work earnings, vacation/severance pay, and appeals.',
      whyItMatters:
        'Official determinations frequently cite UCP-1 rules. Knowing your reporting duties upfront helps prevent accidental overpayments.',
      timingLabel: 'Anytime this week',
      formCode: 'UCP-1',
      officialLink: {
        label: 'PA Department of Labor & Industry — UC Resources',
        url: 'https://www.pa.gov/agencies/dli/programs-services/unemployment',
      },
      appliesWhen: () => true,
    },
    {
      id: 'pa-severance-docs',
      category: 'forms_documents',
      priority: 'high',
      title: 'Gather your signed severance agreement & payout schedule',
      summary:
        'Keep the exact gross severance amount, whether it is paid as a lump sum or continued payroll, and your normal pre-separation weekly pay ready to report.',
      whyItMatters:
        'PA only deducts severance exceeding 40% of the statewide average annual wage, and you must report it accurately on your initial application so PA can calculate whether any weeks are delayed.',
      timingLabel: 'Before submitting claim',
      source: PA_SOURCES.severance,
      substeps: [
        'Locate the gross total severance figure (before taxes).',
        'Check whether any portion is labeled separately as unused PTO/vacation pay vs. severance.',
        'Have your normal weekly gross wage or recent pay stubs handy for PA’s allocation calculation.',
      ],
      appliesWhen: ({ intake }) => intake.receivingSeverance !== 'none',
    },
    {
      id: 'pa-federal-military-forms',
      category: 'forms_documents',
      priority: 'critical',
      title: 'Locate your federal/military separation packet',
      summary:
        'Federal civilian (UCFE) and ex-servicemember (UCX) claims require extra separation forms that private-sector W-2 claims don’t.',
      whyItMatters:
        'Missing these forms is the #1 reason federal and military unemployment claims get stuck waiting for wage verification.',
      timingLabel: 'Before filing or immediately after',
      formCode: 'SF-8 / SF-50 / DD-214',
      substeps: [
        'Federal civilian employees (UCFE): gather Standard Form 8 (SF-8) and Standard Form 50 (SF-50) plus recent LES/W-2.',
        'Ex-servicemembers (UCX): gather your DD-214 Member 4 copy (must show character of service and dates).',
        'Upload requested forms inside benefits.uc.pa.gov as soon as prompted.',
      ],
      appliesWhen: ({ intake }) =>
        intake.employmentType === 'federal' || intake.employmentType === 'military',
    },

    // --- PHONE & APPOINTMENTS ---
    {
      id: 'pa-call-service-center',
      category: 'phone_appointment',
      priority: 'conditional',
      title: 'Call the PA UC Service Center if your claim is complex or stuck',
      summary:
        'You do NOT have to call just to start a straightforward claim (online is faster). Call if you need help with multi-state wages, missing employer FEIN, an unresolved issue, or identity verification.',
      whyItMatters:
        'Reaching a live representative clears wage discrepancies, interstate routing questions, and portal lockouts much faster than waiting passively.',
      timingLabel: 'Only if needed (call early in the week/morning)',
      phoneInfo: {
        label: 'PA UC Service Center Helpline',
        number: HELPLINE,
        hours: `Mon–Fri, 8:00 AM – 4:00 PM ET (Virtual Asst: ${VIRTUAL_ASSISTANT})`,
      },
      source: PA_SOURCES.contact,
      phoneScript: [
        'Start by stating your full name, last 4 digits of SSN (only when verified on the official line), and claim confirmation number.',
        'State clearly what you need resolved (e.g., Combined Wage Claim transfer, missing employer wages on UC-44F, severance review, or identity hold).',
        'Ask: "Is there any open issue or missing document preventing my claim from moving forward?"',
        'Ask for the representative’s name/ID, date, time, and confirmation or ticket number — write it down.',
      ],
      appliesWhen: ({ intake, routing }) =>
        routing.isInterstate ||
        intake.feinStatus === 'no_unsure' ||
        intake.hasValidId !== 'yes' ||
        intake.claimStage === 'initial_submitted' ||
        intake.claimStage === 'reopen_or_additional' ||
        intake.overpaymentStatus !== 'none' ||
        intake.needsBackdate === 'yes' ||
        intake.receivingSeverance === 'over_threshold' ||
        intake.receivingSeverance === 'unsure' ||
        intake.employmentType === 'federal' ||
        intake.employmentType === 'military',
    },
    {
      id: 'pa-careerlink-direct-phone',
      category: 'phone_appointment',
      priority: 'recommended',
      title: 'Tip: Use a local PA CareerLink® office for help or direct UC phone access',
      summary:
        'If you get busy signals on the helpline, lack a printer/scanner, or want free resume help, visit your county’s PA CareerLink® center in person.',
      whyItMatters:
        'Many local PA CareerLink® offices offer free computers/scanners and dedicated courtesy phones or scheduling options to help resolve UC issues.',
      timingLabel: 'Optional — helpful if stuck online or by phone',
      officialLink: {
        label: 'Find Your Local PA CareerLink® Office',
        url: 'https://www.pacareerlink.pa.gov',
      },
      appliesWhen: () => true,
    },

    // --- ONGOING CERTIFICATIONS ---
    {
      id: 'pa-weekly-certification',
      category: 'certification',
      priority: 'critical',
      title: 'File your weekly certification every single week',
      summary:
        'Pennsylvania uses WEEKLY certifications (not biweekly). Each claim week runs Sunday through Saturday — certify starting the Sunday after that week ends online, or call PAT (Pennsylvania Automated Telephone) at 1-888-255-4728 if you don’t want to file online.',
      whyItMatters:
        'Even if your claim is still pending review or in an unpaid waiting week, keep filing every week! If you stop certifying while waiting and get approved later, you won’t be paid for weeks you skipped.',
      timingLabel: 'Every Sunday–Monday going forward',
      dueDate: { from: 'nextCertification', offsetDays: 0, label: 'Next weekly certification' },
      officialLink: {
        label: 'File Weekly Certification Online',
        url: 'https://benefits.uc.pa.gov',
      },
      phoneInfo: {
        label: 'PAT (Pennsylvania Automated Telephone)',
        number: PAT_LINE,
        hours: '24/7 automated phone filing (if you prefer not to file online)',
      },
      source: PA_SOURCES.weeklyCert,
      substeps: [
        'Choose your method: file online at benefits.uc.pa.gov, OR call PAT (Pennsylvania Automated Telephone) at 1-888-255-4728 (available 24/7) if you don’t want to file online.',
        'Report GROSS earnings (before taxes) for the week you actually WORKED — not the week you were paid.',
        'Always answer honestly whether you were able and available for suitable work.',
        'Keep certifying every week while waiting for a separation decision, severance clearance, or appeal hearing.',
      ],
      appliesWhen: () => true,
    },
    {
      id: 'pa-work-search-log',
      category: 'certification',
      priority: 'high',
      title: 'Start & keep a Weekly Work Search Log (keep for 2 years)',
      summary:
        'Beginning in week 3 of your benefit year, complete 2 job applications + 1 work search activity per week (reduced if you work part-time).',
      whyItMatters:
        'You don’t mail the log every week, but PA L&I can audit your claim and ask for proof up to 2 years later. Missing records can trigger an overpayment.',
      timingLabel: 'Starts Week 3 of your claim',
      substeps: [
        'Log each job application: date, employer name, contact info/website, job title, how you applied, and outcome.',
        'Log 1 qualifying work search activity (job fair, networking, PA CareerLink® workshop, resume posting, civil service test — or a 3rd job application).',
        'A formal job interview counts in place of an application or work search activity.',
        'Store your log safely (digital spreadsheet or printed folder) for 2 full years.',
      ],
      appliesWhen: ({ intake }) => !intake.expectingWrittenRecall,
    },
    {
      id: 'pa-recall-waiver-check',
      category: 'certification',
      priority: 'recommended',
      title: 'Keep written proof of your expected recall / return-to-work date',
      summary:
        'Because you expect to be recalled, PA may waive work search requirements ONLY if your employer gave you a written return-to-work date (typically within a qualifying period).',
      whyItMatters:
        'If you assume you are waived without proper written confirmation, you could lose eligibility for failing to complete weekly work searches.',
      timingLabel: 'Keep handy for verification',
      substeps: [
        'Save the letter or email showing your employer’s expected recall date.',
        'Confirm on your PA UC portal whether your work-search requirement is marked waived — if not, continue completing 2 applications + 1 activity.',
      ],
      appliesWhen: ({ intake }) => intake.expectingWrittenRecall,
    },

    // --- FOLLOW-UP & APPEALS ---
    {
      id: 'pa-appeal-deadline-21',
      category: 'follow_up_appeal',
      priority: 'critical',
      title: 'File your appeal within 21 calendar days of your Determination date',
      summary:
        'If you disagree with your Notice of Determination (financial or eligibility), submit a written appeal online via benefits.uc.pa.gov, by mail, or fax before the 21-day deadline.',
      whyItMatters:
        'Appeal deadlines in PA are strictly enforced. Missing day 21 usually makes the determination final. (If day 21 falls on a weekend or PA state holiday, it moves to the next business day.)',
      timingLabel: 'Strict 21-day deadline',
      dueDate: {
        from: 'determinationDate',
        offsetDays: 21,
        label: '21-day appeal deadline',
        isDeadline: true,
      },
      officialLink: {
        label: 'File Appeal on PA UC Benefits Portal',
        url: 'https://benefits.uc.pa.gov',
      },
      source: PA_SOURCES.overview,
      substeps: [
        'Check the exact "Determination Date" / "Mailing Date" printed on the notice — NOT the day it arrived in your mailbox.',
        'In your appeal statement, state simply that you disagree with the determination and why (keep it factual and concise).',
        'IMPORTANT: Keep filing your weekly certifications every week while waiting for your Referee hearing!',
        'If you disagree with the Referee decision later, you also have 21 calendar days to appeal to the UC Board of Review (and 30 days after that to Commonwealth Court).',
      ],
      appliesWhen: ({ intake }) => hasDecision(intake.claimStage),
    },
    {
      id: 'pa-keep-certifying-during-appeal',
      category: 'follow_up_appeal',
      priority: 'high',
      title: 'Prepare your Referee hearing evidence packet',
      summary:
        'For a PA UC Referee hearing, organize exhibits (texts, emails, handbook excerpts, timelines) and submit copies ahead of the scheduled hearing date.',
      whyItMatters:
        'Referees base decisions ONLY on sworn testimony and admitted evidence at the hearing — things you didn’t bring or send usually can’t be considered later.',
      timingLabel: 'Before scheduled hearing date',
      substeps: [
        'Read your Notice of Hearing carefully — note whether the hearing is by telephone or in person, and the exact call-in instructions.',
        'Make copies of all documents you want the Referee to review and follow the notice’s deadline to send them to the Referee office (and employer if listed).',
        'Line up any firsthand witnesses if relevant and test your phone signal 15 minutes early.',
      ],
      appliesWhen: ({ intake }) => intake.claimStage === 'appealing',
    },
    {
      id: 'pa-request-backdate',
      category: 'phone_appointment',
      priority: 'high',
      title: 'Request backdating directly through PA UC (and write down your reason)',
      summary:
        'You typically cannot backdate a claim or missed week automatically online. File for the current week right away, then contact the PA UC Service Center (or reply via portal message) to request backdating to your earlier week.',
      whyItMatters:
        'Pennsylvania requires a qualifying reason ("good cause") to grant backdating — and waiting longer reduces the chance your request is approved.',
      timingLabel: 'As soon as possible (don’t wait)',
      phoneInfo: {
        label: 'PA UC Service Center Helpline',
        number: HELPLINE,
        hours: 'Mon–Fri, 8:00 AM – 4:00 PM ET',
      },
      substeps: [
        'Submit your claim for the CURRENT week first so you don’t lose any more time while waiting for backdating review.',
        'Write down the exact Sunday–Saturday week(s) you want backdated and the exact reason you could not file on time.',
        'Save any proof of what prevented you from filing (screenshots of portal errors, phone call logs, doctor’s notes, or HR emails).',
        'Call the PA UC Service Center or use your portal message center to ask for a backdating request — write down the rep’s name and confirmation number.',
      ],
      phoneScript: [
        'State clearly: "I’m calling to request backdating for my PA UC claim to the week starting [date]."',
        'Give the specific reason you couldn’t file earlier (e.g., portal error, couldn’t get through on the phone, illness, or misleading separation info) and offer to send proof.',
        'Confirm whether any separate determination will be mailed and keep certifying current weeks while waiting.',
      ],
      appliesWhen: ({ intake }) => intake.needsBackdate === 'yes',
    },
    {
      id: 'pa-check-overpayment',
      category: 'follow_up_appeal',
      priority: 'high',
      title: 'Check your overpayment balance, classification & waiver options',
      summary:
        'Review your existing overpayment notice on benefits.uc.pa.gov to confirm whether it is classified as non-fault, fault, or fraud — and whether a waiver request or payment plan applies.',
      whyItMatters:
        'PA offsets active weekly benefit payments toward open overpayments (up to 1/3 for non-fault; up to 100% plus potential penalty weeks for fault/fraud). Knowing the exact balance prevents surprises.',
      timingLabel: 'Check right away (before or while filing)',
      officialLink: {
        label: 'View Overpayment Details on PA UC Portal',
        url: 'https://benefits.uc.pa.gov',
      },
      substeps: [
        'Sign in to benefits.uc.pa.gov and open the Overpayment / Determinations section to check the remaining balance and exact classification.',
        'If the overpayment is non-fault and repayment would cause financial hardship, check if you qualify to submit a waiver request.',
        'If you already agreed to a payment plan, ask PA UC how weekly benefit offsets interact with scheduled payments.',
        'Still file and certify every eligible week — even if a week is offset to $0, it pays down your balance faster.',
      ],
      appliesWhen: ({ intake }) => intake.overpaymentStatus !== 'none',
    },
    {
      id: 'pa-taxes-1099g',
      category: 'follow_up_appeal',
      priority: 'recommended',
      title: 'Decide whether to withhold 10% federal tax from benefits',
      summary:
        'Unemployment benefits are federally taxable income. You can elect 10% federal withholding on your portal (PA state income tax generally does not apply to regular PA UC).',
      whyItMatters:
        'Withholding now helps avoid a surprise tax bill next spring when you receive Form 1099-G.',
      timingLabel: 'Optional — inside portal settings',
      formCode: '1099-G',
      appliesWhen: () => true,
    },
  ],
  eligibilityFlags: [
    {
      id: 'pa-flag-layoff',
      severity: 'positive',
      title: 'Lack-of-work / layoff is the most straightforward path',
      detail:
        'Layoffs, downsizing, position eliminations, and ended temp/contract assignments generally qualify without a contested separation review, assuming you meet base-year wage requirements.',
      tip: 'Still answer all portal questions accurately and submit your first weekly claim on time.',
      appliesWhen: ({ intake }) =>
        intake.separationReason === 'layoff' || intake.separationReason === 'contract_ended',
    },
    {
      id: 'pa-flag-reduced-hours',
      severity: 'positive',
      title: 'Partial unemployment may apply if your hours were cut',
      detail:
        'In PA, you can collect partial UC benefits if your hours/earnings dropped significantly through no fault of your own and your weekly gross earnings are below your partial benefit credit threshold.',
      tip: 'Always report your GROSS wages for the week worked — never net take-home pay.',
      appliesWhen: ({ intake }) =>
        intake.separationReason === 'reduced_hours' || intake.currentlyWorkingPartTime,
    },
    {
      id: 'pa-flag-fired-general',
      severity: 'caution',
      title: 'Separation review likely (Discharge / Fired)',
      detail:
        'In PA discharge cases, the employer generally bears the burden of proving "willful misconduct" (intentional rule violation or deliberate disregard). Never skip filing just because you were discharged.',
      tip: 'Be calm, factual, and specific about exact dates, any prior warnings, and your side of events.',
      appliesWhen: ({ intake }) => isDischargeReason(intake.separationReason),
    },
    {
      id: 'pa-flag-rule-violation',
      severity: 'info',
      title: 'PA Rule Violation standard (policy + awareness + consistency)',
      detail:
        'For an alleged rule violation, PA typically checks whether a reasonable rule existed, whether you knew about it, whether you actually violated it, and whether you had good cause (or if the rule wasn’t consistently enforced).',
      tip: 'Save your employee handbook section, any written warnings, and examples if similar situations were handled differently.',
      appliesWhen: ({ intake }) => intake.separationReason === 'fired_rule_violation',
    },
    {
      id: 'pa-flag-absenteeism',
      severity: 'info',
      title: 'PA Absenteeism review (warnings, call-offs & good cause)',
      detail:
        'Absences caused by documented illness, injury, or emergency — especially when you followed the employer’s call-off procedure — are often treated differently from unexcused no-call/no-show absences.',
      tip: 'Gather call-off logs, doctor’s notes, texts to your supervisor, and your attendance policy.',
      appliesWhen: ({ intake }) => intake.separationReason === 'fired_absenteeism',
    },
    {
      id: 'pa-flag-drug-test',
      severity: 'caution',
      title: 'PA Drug / Alcohol Test separation rules',
      detail:
        'Pennsylvania UC Law has a dedicated section for failed or refused workplace drug/alcohol tests. The employer generally must show an established substance abuse policy and that the test complied with that policy.',
      tip: 'Keep a copy of the testing policy, chain-of-custody/results paperwork, and any relevant prescription documentation.',
      appliesWhen: ({ intake }) => intake.separationReason === 'fired_drug_test',
    },
    {
      id: 'pa-flag-performance-fit',
      severity: 'positive',
      title: 'Performance / "Not a Good Fit" is often NOT willful misconduct',
      detail:
        'Under PA UC law, struggling to meet quotas, making honest mistakes, or simply not being a good fit — despite working to the best of your ability — generally does NOT count as disqualifying willful misconduct.',
      tip: 'Be ready to explain clearly that you performed the job to the best of your ability and note any lack of training or warnings.',
      appliesWhen: ({ intake }) =>
        intake.separationReason === 'fired_unsatisfactory_performance' ||
        intake.separationReason === 'fired_not_good_fit',
    },
    {
      id: 'pa-flag-negative-attitude',
      severity: 'info',
      title: 'Negative Attitude allegations depend on specific conduct',
      detail:
        'General or subjective labels like "bad attitude" usually require the employer to prove specific, documented incidents or warnings showing willful misconduct — not just personality differences.',
      tip: 'Stick strictly to concrete facts, dates, and whether you received prior written warnings.',
      appliesWhen: ({ intake }) => intake.separationReason === 'fired_negative_attitude',
    },
    {
      id: 'pa-flag-equipment-damage',
      severity: 'info',
      title: 'Equipment / Property Damage — accident vs. negligence',
      detail:
        'An isolated, unintentional mistake or ordinary accident typically does not establish willful misconduct, whereas intentional damage or repeated careless disregard of known safety rules can.',
      tip: 'Document what happened factually, including any maintenance issues, training gaps, or incident reports.',
      appliesWhen: ({ intake }) => intake.separationReason === 'fired_equipment_damage',
    },
    {
      id: 'pa-flag-harassment',
      severity: 'caution',
      title: 'Harassment allegation — prepare detailed factual timeline',
      detail:
        'Alleged harassment of coworkers or customers is treated as a serious misconduct review. PA fact-finding (and any Referee hearing) relies heavily on direct, firsthand evidence and timelines.',
      tip: 'Write down exact dates, locations, who was present, and save relevant messages/HR emails before submitting statements.',
      appliesWhen: ({ intake }) => intake.separationReason === 'fired_harassment',
    },
    {
      id: 'pa-flag-unknown-discharge',
      severity: 'info',
      title: 'Discharge — Unknown Reason (file now, ask in writing)',
      detail:
        'Even if your employer didn’t tell you why you were let go, you can and should file right away. The employer must explain the reason to PA UC during adjudication.',
      tip: 'Send a brief, polite email to HR asking for your written separation reason and keep a copy of their reply (or non-reply).',
      appliesWhen: ({ intake }) => intake.separationReason === 'fired_unknown_reason',
    },
    {
      id: 'pa-flag-quit',
      severity: 'caution',
      title: 'Higher burden of proof (Voluntary Quit)',
      detail:
        'If you resigned, PA requires the claimant to show a "necessitous and compelling" reason and that you took reasonable steps to preserve your job (such as notifying HR/management) before quitting.',
      tip: 'Save all written complaints, HR emails, pay-cut notices, schedules, or medical advice showing why you had no reasonable alternative.',
      appliesWhen: ({ intake }) =>
        intake.separationReason === 'quit_work_conditions' ||
        intake.separationReason === 'quit_personal' ||
        intake.separationReason === 'quit_new_job',
    },
    {
      id: 'pa-flag-1099',
      severity: 'blocker',
      title: 'Self-employed / 1099 work usually does NOT qualify for regular PA UC',
      detail:
        'Regular state unemployment insurance is funded by employer payroll taxes on W-2 wages. Pure 1099/independent contractor income typically isn’t covered (the temporary pandemic PUA program ended).',
      tip: 'If you ALSO had W-2 wages in your base year (mixed income) or believe you were misclassified as 1099, still review your base year carefully or consult legal aid / PA UC.',
      appliesWhen: ({ intake }) => intake.employmentType === 'self_employed_1099',
    },
    {
      id: 'pa-flag-employment-unsure',
      severity: 'info',
      title: 'Check whether you were a W-2 employee or a 1099 contractor',
      detail:
        'Regular PA UC is based on W-2 wages. If your employer took taxes out of your pay or sent you a W-2, you were probably a W-2 employee. Work paid only on a 1099 usually isn’t covered.',
      tip: 'If you were paid on a 1099 but worked like an employee, you may have been misclassified. Ask PA UC or legal aid.',
      appliesWhen: ({ intake }) => intake.employmentType === 'unsure',
    },
    {
      id: 'pa-flag-under-18-weeks',
      severity: 'caution',
      title: 'Possible base-year credit week shortfall',
      detail:
        'Pennsylvania generally requires at least 18 credit weeks and minimum qualifying wages inside your base year. With fewer than 18 weeks, you might get a financially ineligible UC-44F notice.',
      tip: 'Check if you had wages from a previous job or ANOTHER state in your base year (Combined Wage Claim). Always verify the UC-44F wage chart.',
      source: PA_SOURCES.creditWeeks,
      appliesWhen: ({ intake }) =>
        intake.weeksWorkedInBaseYear === 'under_18' || intake.baseYearWages === 'under_min',
    },
    {
      id: 'pa-flag-severance',
      severity: 'info',
      title: 'Severance pay may delay (not erase) weekly payments',
      detail:
        'Under PA UC law, only severance above 40% of the statewide average annual wage is deducted week-by-week from your benefits. Below that threshold, severance generally does not reduce PA UC.',
      tip: 'Even if you expect a large severance delay, file your claim right away so your 52-week benefit year begins and keep your paperwork ready.',
      source: PA_SOURCES.severance,
      appliesWhen: ({ intake }) => intake.receivingSeverance !== 'none',
    },
    {
      // https://www.pa.gov/agencies/dli/programs-services/unemployment/for-employers/uc-benefits (checked 2026-12-29)
      id: 'pa-flag-pto',
      severity: 'info',
      title: 'How a vacation / PTO payout affects your benefits',
      detail:
        'PA only deducts vacation pay if you have a definite date to return to work and the pay is more than your partial benefit credit. On a permanent or indefinite layoff, it isn’t deducted.',
      tip: 'Still report it when PA asks, and keep paperwork that shows it separately from any severance, because severance has its own rules.',
      source: PA_SOURCES.vacation,
      appliesWhen: ({ intake }) => intake.receivingPtoPayout,
    },
    {
      // https://www.pa.gov/services/dli/apply-for-unemployment-compensation-benefits.html (checked 2026-12-29)
      id: 'pa-flag-language',
      severity: 'info',
      title: 'PA offers free language help',
      detail: `PA’s Office of Unemployment Compensation provides language services free of charge. Spanish speakers can also file weekly certifications by phone at ${SPANISH_CERTIFICATION_LINE}.`,
      tip: 'When you call, say your language first and ask for an interpreter. Don’t guess at a question you don’t fully understand.',
      source: PA_SOURCES.apply,
      appliesWhen: ({ intake }) => intake.preferredLanguage !== 'en',
    },
    {
      id: 'pa-flag-school',
      severity: 'info',
      title: 'School / educational employee "Reasonable Assurance" rule',
      detail:
        'If you work for a school, university, or bus/cafeteria contractor serving schools and have "reasonable assurance" of returning after a scheduled break (summer/winter), you may not be eligible during that break.',
      tip: 'Keep any official notice showing whether your position is actually terminated vs. continuing next term.',
      appliesWhen: ({ intake }) => intake.workedForSchool,
    },
    {
      id: 'pa-flag-pension',
      severity: 'info',
      title: 'Pension, retirement, or Workers’ Comp reporting',
      detail:
        'Certain employer-funded pensions/retirement distributions and Workers’ Compensation payments can affect weekly PA UC amounts and must be disclosed on your application.',
      tip: 'Be ready to share whether the employer contributed 100% vs. part of the pension plan.',
      appliesWhen: ({ intake }) => intake.receivingPension || intake.receivingWorkersComp,
    },
    {
      id: 'pa-flag-backdate',
      severity: 'caution',
      title: 'Backdating requires approval — file for this week first',
      detail:
        'In Pennsylvania, backdating is NOT automatic. PA UC generally only approves backdating when there was a qualifying reason beyond your control (such as a documented system issue, serious illness, or misleading employer/agency guidance). Simply waiting, forgetting, or assuming you didn’t qualify is typically denied.',
      tip: 'Always file your claim for the current week immediately — even while requesting backdating — so you stop losing additional weeks. Save any screenshots, phone logs, or notes that prove why you filed late.',
      appliesWhen: ({ intake }) => intake.needsBackdate !== 'no',
    },
    {
      id: 'pa-flag-overpayment',
      severity: 'caution',
      title: 'Existing overpayment will affect how PA pays your weekly benefits',
      detail:
        'In PA, a non-fault overpayment is generally recouped by offsetting up to 1/3 (33.3%) of each eligible weekly benefit payment. A fault or fraud overpayment can offset up to 100% of weekly payments and may include penalty weeks that must be served before cash payments resume.',
      tip: 'Don’t skip filing or weekly certifications: eligible offset weeks still reduce your balance (and serve any required penalty weeks). Check if you are eligible to request an overpayment waiver for non-fault balances.',
      appliesWhen: ({ intake }) => intake.overpaymentStatus !== 'none',
    },
    {
      id: 'pa-flag-reopen-vs-additional',
      severity: 'info',
      title: 'Reopen Claim vs. Additional Claim vs. New Benefit Year',
      detail:
        'Use Reopen when you have an active benefit year and simply stopped certifying without a new job separation. Use Additional if you returned to work and separated again (or had hours cut) within the same 52-week benefit year. If your Benefit Year Ending (BYE) date has passed, file a new initial claim.',
      tip: 'Good news: you generally do NOT have to serve a second unpaid waiting week when reopening or filing an additional claim inside the same benefit year.',
      appliesWhen: ({ intake }) => intake.claimStage === 'reopen_or_additional',
    },
    {
      id: 'pa-flag-waiting-week',
      severity: 'info',
      title: 'Expect 1 unpaid "Waiting Week" in PA',
      detail:
        'The first eligible week you certify in your benefit year is an unpaid waiting week. Your first actual payment begins for your second eligible certified week.',
      tip: 'You still MUST file that waiting week certification — otherwise the clock never clears.',
      appliesWhen: ({ intake }) => intake.claimStage === 'not_yet' || intake.claimStage === 'initial_submitted',
    },
  ],
  documentRules: [
    {
      id: 'doc-determination-notice',
      label: 'Notice of Determination & mailing envelope',
      whyNeeded: 'Shows the exact Determination Date that starts your 21-day appeal clock.',
      whereToFind: 'PA UC portal "Correspondence" tab or mail.',
      requirement: 'essential',
      appliesWhen: ({ intake }) => hasDecision(intake.claimStage),
    },
    {
      id: 'doc-hearing-notice',
      label: 'Notice of Hearing (once it arrives)',
      whyNeeded: 'Shows when your hearing is, how to join it, and when your documents are due.',
      whereToFind: 'Mailed after you appeal. Also check your PA UC portal messages.',
      requirement: 'if_applicable',
      appliesWhen: ({ intake }) => intake.claimStage === 'appealing',
    },
    {
      id: 'doc-wage-proof',
      label: 'Pay stubs & W-2s that show your correct wages',
      whyNeeded: 'Needed if the decision is about how much you earned or how many weeks you worked.',
      whereToFind: 'Employer payroll app (ADP, Workday, Paychex) or tax folder.',
      requirement: 'if_applicable',
      appliesWhen: ({ intake }) => hasDecision(intake.claimStage),
    },
    {
      id: 'doc-gov-id',
      label: 'Government-issued photo ID',
      whyNeeded: 'Identity verification on the PA UC portal (ID.me / Keystone ID).',
      whereToFind: 'PA driver’s license, state ID card, or passport.',
      requirement: 'essential',
      appliesWhen: beforeDecision,
    },
    {
      id: 'doc-ssn-card',
      label: 'Social Security Number (enter on official PA.gov site only)',
      whyNeeded: 'Matches your claim to reported quarterly employer wages.',
      whereToFind: 'Social Security card or W-2 (do NOT enter it in this app).',
      requirement: 'essential',
      appliesWhen: beforeDecision,
    },
    {
      id: 'doc-work-auth',
      label: 'Employment Authorization / Alien Registration info',
      whyNeeded: 'PA verifies legal work authorization during your base year and benefit year.',
      whereToFind: 'EAD card, green card, or visa documentation.',
      requirement: 'essential',
      appliesWhen: (ctx) => beforeDecision(ctx) && ctx.intake.workAuthorization === 'work_authorized',
    },
    {
      id: 'doc-work-auth-if-needed',
      label: 'Work authorization papers, if you aren’t a U.S. citizen',
      whyNeeded: 'PA verifies legal work authorization during your base year and benefit year.',
      whereToFind: 'EAD card, green card, or visa documentation.',
      requirement: 'if_applicable',
      appliesWhen: (ctx) => beforeDecision(ctx) && ctx.intake.workAuthorization === 'unsure',
    },
    {
      id: 'doc-employer-list',
      label: 'Names, addresses, phone numbers & exact dates for all employers (last 18 months)',
      whyNeeded: 'Required to look up employer accounts and calculate your base year.',
      whereToFind: 'W-2s, pay stubs, offer letters, HR portal.',
      requirement: 'essential',
      appliesWhen: beforeDecision,
    },
    {
      id: 'doc-fein',
      label: 'Employer FEIN or PA UC Account Number',
      whyNeeded: 'Ensures wages map to the exact employer payroll account (avoids wrong-company delays).',
      whereToFind: 'Box b of your W-2 form (format XX-XXXXXXX).',
      requirement: 'essential',
      appliesWhen: beforeDecision,
    },
    {
      id: 'doc-paystubs-w2',
      label: 'Recent pay stubs & last year’s W-2(s)',
      whyNeeded: 'Double-check your UC-44F Financial Determination for missing wages or credit weeks.',
      whereToFind: 'Employer payroll app (ADP, Workday, Paychex) or tax folder.',
      requirement: 'essential',
      appliesWhen: beforeDecision,
    },
    {
      id: 'doc-bank-info',
      label: 'Bank routing & account numbers (for official site only)',
      whyNeeded: 'Fastest way to receive weekly payments via direct deposit (UC-310).',
      whereToFind: 'Checkbook or online banking app (do NOT enter here).',
      requirement: 'helpful',
      appliesWhen: (ctx) =>
        beforeDecision(ctx) && ctx.intake.prefersDirectDeposit !== 'debit_card',
    },
    {
      id: 'doc-separation-letter',
      label: 'Termination / layoff notice or written recall letter',
      whyNeeded: 'Documents your separation date and reason clearly for adjudication.',
      whereToFind: 'HR exit email or physical separation packet.',
      requirement: 'if_applicable',
      appliesWhen: ({ intake }) =>
        intake.hasSeparationNotice ||
        intake.expectingWrittenRecall ||
        intake.separationReason !== 'unsure',
    },
    {
      id: 'doc-severance-agreement',
      label: 'Signed severance / separation agreement & PTO payout breakdown',
      whyNeeded: 'PA requires exact gross severance amounts and pay structure to check the threshold.',
      whereToFind: 'HR exit packet or legal/offer email.',
      requirement: 'essential',
      appliesWhen: ({ intake }) => intake.receivingSeverance !== 'none',
    },
    {
      id: 'doc-union-info',
      label: 'Union local name, number & hiring hall contact',
      whyNeeded: 'The portal asks if you obtain work through a union hiring hall.',
      whereToFind: 'Union membership card or steward.',
      requirement: 'if_applicable',
      appliesWhen: (ctx) => beforeDecision(ctx) && ctx.intake.unionMember,
    },
    {
      id: 'doc-fed-mil',
      label: 'SF-8 & SF-50 (federal) or DD-214 Member 4 (military)',
      whyNeeded: 'Required to locate federal (UCFE) or military (UCX) wage records.',
      whereToFind: 'Agency HR exit packet / eOPF / milConnect.',
      requirement: 'essential',
      appliesWhen: ({ intake }) =>
        intake.employmentType === 'federal' || intake.employmentType === 'military',
    },
    {
      id: 'doc-evidence-quit-fired',
      label: 'Written timeline, HR emails, warnings, texts, or medical notes',
      whyNeeded: 'Supports your claim during PA fact-finding or a Referee appeal hearing.',
      whereToFind: 'Personal email archive, phone screenshots (save as PDF).',
      requirement: 'essential',
      appliesWhen: ({ intake }) =>
        isDischargeReason(intake.separationReason) ||
        [
          'quit_work_conditions',
          'quit_personal',
          'quit_new_job',
        ].includes(intake.separationReason),
    },
  ],
}

function intakeNoteQuitOrFired(): string {
  return 'Keep your explanation strictly factual: state who, what, when, and what steps you took to resolve the issue before separation.'
}
