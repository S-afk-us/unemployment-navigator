import { hasDecision, isDischargeReason } from '../../types/claim'
import type { EvaluationContext, SeveranceThreshold, StateRulePack } from '../schema'
import {
  HELPLINE,
  PA_SOURCES,
  PAT_LINE,
  SPANISH_CERTIFICATION_LINE,
  UC_EMAIL,
  VIRTUAL_ASSISTANT,
  VISIT_LINE,
} from './PA.sources'
import { PA_TROUBLES } from './PA.troubles'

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

// https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/using-the-uc-system/claimant-faqs/filing-for-unemployment-compensation-faqs (checked 2026-12-30)
const WORK_PAPERS =
  'PA requires clear pictures of the front and back of your Social Security card and work authorization within 14 days. Without them, you can’t get benefits. This includes naturalized citizens.'
const WORK_PAPERS_PLACES =
  'Email them to greencard@pa.gov, with your first and last name as the subject. Or mail copies to 651 Boas Street, Central Office, Room 625, Attn: Jen M., Harrisburg, PA 17121.'

export const PA_RULE_PACK: StateRulePack = {
  code: 'PA',
  name: 'Pennsylvania',
  coverage: 'full',
  agencyName: 'PA Department of Labor & Industry — Unemployment Compensation (UC)',
  agencyShortName: 'PA UC',
  officialPortalUrl: 'https://benefits.uc.pa.gov',
  portalName: 'PA UC Benefits Portal',
  handbookUrl: PA_SOURCES.handbook.url,
  helplinePhone: HELPLINE,
  helplineHours: 'Mon–Fri, 8:00 AM – 4:00 PM ET',
  automatedPhoneLabel: 'PAT (Pennsylvania Teleclaims) — Weekly Certifications',
  automatedPhone: `${PAT_LINE} (24/7, PIN needed)`,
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
  // PA's own pages disagree (checked 2026-12-30). The handbook (UCP-1, page 9) says someone who files
  // on Monday the 3rd certifies from Sunday the 9th until 11 PM on Saturday the 15th. The weekly
  // certification page says "typically the second Sunday." We go by the earlier one, because being
  // told the later date could cost someone a week.
  certificationWindow: {
    closes: '11 PM on Saturday',
    firstNote:
      'Go by the date on your confirmation. PA’s handbook says you can file from the first Sunday after you apply, but one PA web page says it’s typically the second. If you aren’t sure, try the first one.',
  },
  // https://www.pa.gov/agencies/dli/departments-offices/workers-and-employers/office-of-unemployment-compensation/important-information
  waitAfterFullWeek: true,
  workSearchStartWeek: 3,
  timelineActionIds: {
    registration: 'pa-register-careerlink',
    appeal: 'pa-appeal-deadline-21',
  },
  getSeveranceThreshold,
  workSearchSummary:
    'Starting in week 3 of your claim, do 2 job applications + 1 work search activity every week. You’re excused if you have a written recall date, or get work through a union hiring hall. Keep records for 2 years.',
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
      // https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/benefit-guide/partial-benefit-credit
      term: 'Partial benefit credit',
      pattern: /partial benefit credit/i,
      meaning:
        '30% of your weekly benefit rate. You can earn up to this much in a week before it lowers your payment.',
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
      meaning: 'A real, serious reason that left you no other choice but to quit.',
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
        'Submit your initial application on the official PA UC Benefits Portal, even if you are receiving severance or expect a separation review.',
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
        'Did you work this week? If you worked about 80% or more of your usual hours, wait until Sunday to apply. If you apply too early, PA will deny your first week.',
        'Create an account on benefits.uc.pa.gov, or sign in if you have one. Use an email you check every day. This login is separate from the Keystone ID you’ll use for PA CareerLink®.',
        'Have your Social Security Number, driver’s license/state ID, last 18 months of employer names/addresses/dates, and bank routing + account numbers ready to enter on the official state site ONLY.',
        'If you worked for multiple employers or in another state in the last 18 months, report every single one so PA can route wages accurately.',
        'Print or save the confirmation page before you close the browser. It shows when to file your first weekly certification, and PA emails you a copy.',
      ],
      troubles: PA_TROUBLES.fileOnline,
      appliesWhen: ({ intake }) => intake.claimStage === 'not_yet',
    },
    {
      id: 'pa-reopen-or-additional-claim',
      category: 'file_online',
      priority: 'critical',
      title: 'Reopen your existing PA UC claim',
      summary:
        'Sign in to your existing benefits.uc.pa.gov account (do NOT create a second one) and reopen your claim. It’s the same step whether you stopped filing or found work and then lost that job too.',
      whyItMatters:
        'A reopened claim starts on the Sunday of the week you reopen it. If you wait, you can miss a week of benefits and have to ask PA to backdate it.',
      timingLabel: 'Do first — this week',
      dueDate: { from: 'thisClaimWeek', offsetDays: 2, label: 'Target reopen date' },
      officialLink: {
        label: 'Reopen on PA UC Portal',
        url: 'https://benefits.uc.pa.gov',
      },
      source: PA_SOURCES.reopenPage,
      substeps: [
        'Check your Benefit Year Ending (BYE) date on your dashboard first — if your benefit year already ended, you’ll need to file a brand-new initial claim instead.',
        'Reopen during the first week you’re out of work. If you worked about 80% or more of your usual hours this week, wait until Sunday.',
        'If you’ve worked since you last filed, have that employer’s name, address, FEIN, your first and last day, and your gross pay ready.',
        'Save your confirmation page. You can file your first weekly certification the following Sunday, not the same week you reopen.',
      ],
      troubles: PA_TROUBLES.reopen,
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
      source: PA_SOURCES.workSearchFaq,
      substeps: [
        'Live outside PA? If you commute into Pennsylvania for work, register here. If the area where you’ll look for work is outside Pennsylvania, register with that state’s employment service instead, within the same 30 days.',
        'Create an account on pacareerlink.pa.gov using the same legal name and mailing address as your UC claim.',
        'Complete the full registration profile — not just creating a login — and post or upload a current resume.',
        'Take a screenshot or print your PA CareerLink® registration confirmation for your records.',
      ],
      troubles: PA_TROUBLES.careerLink,
      appliesWhen: ({ intake }) =>
        intake.claimStage !== 'appealing' && !intake.expectingWrittenRecall,
    },
    {
      id: 'pa-direct-deposit',
      category: 'file_online',
      priority: 'recommended',
      title: 'Set up Direct Deposit (or confirm debit card choice)',
      summary:
        'Choose direct deposit on your PA UC dashboard. Once it’s set up, payments reach your bank 1 or 2 business days after PA processes them. Form UC-310 is the paper way to do it, and takes about a week.',
      whyItMatters:
        'Direct deposit avoids mail delays and card activation steps. Only enter bank routing/account numbers inside the official benefits.uc.pa.gov site.',
      timingLabel: 'Right after initial claim',
      formCode: 'UC-310',
      officialLink: {
        label: 'Manage Payment Method on PA UC Portal',
        url: 'https://benefits.uc.pa.gov',
      },
      source: PA_SOURCES.directDeposit,
      substeps: [
        'Sign in to benefits.uc.pa.gov and update the payment method on your dashboard.',
        'Double-check your routing and account numbers before submitting — typos delay payments.',
        'Note: payments still only start after eligibility is approved and your unpaid waiting week is cleared.',
      ],
      troubles: PA_TROUBLES.directDeposit,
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
      source: PA_SOURCES.filingFaq,
      troubles: PA_TROUBLES.combinedWages,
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
        'This form decides if you’ve earned enough and how much you’d get. If a job or some wages are missing, you only have 21 calendar days from the date on the form to protest it.',
      timingLabel: 'Watch mail & portal (usually within a week of filing)',
      dueDate: { from: 'claimFiled', offsetDays: 7, label: 'Expect it by about' },
      formCode: 'UC-44F',
      source: PA_SOURCES.eligibility,
      substeps: [
        'Compare every quarter’s wages against your W-2s and final pay stubs.',
        'Verify your employer name(s) and count of credit weeks (PA generally requires 18+ credit weeks).',
        'If you hear about a Form UC-44FR, that one goes to employers. It’s about what your employer pays, so you don’t need to do anything with it.',
        'If any wages are missing or wrong, gather your pay stubs/W-2s and file a wage protest or an appeal within 21 calendar days.',
      ],
      troubles: PA_TROUBLES.wageDecision,
      appliesWhen: ({ intake }) =>
        intake.claimStage === 'not_yet' || intake.claimStage === 'initial_submitted',
    },
    {
      id: 'pa-separation-questionnaire',
      category: 'forms_documents',
      priority: 'high',
      title: 'Prepare your written separation timeline & facts',
      summary:
        'Because you weren’t simply laid off for lack of work, expect fact-finding: PA UC may call you for an interview or send a questionnaire, to get your side of the story.',
      whyItMatters:
        'This is your chance to give your side before PA decides. Vague or late answers can hurt your case, so have your dates and proof ready.',
      timingLabel: 'Prepare now, before PA contacts you',
      formCode: 'Fact-Finding Questionnaire',
      source: PA_SOURCES.eligibility,
      substeps: [
        'Write a short, neutral chronological timeline with exact dates (start date, key incidents/warnings/meetings, last day worked).',
        intakeNoteQuitOrFired(),
        'Save relevant emails, HR messages, schedules, performance reviews, doctor’s notes, or texts — convert them to PDF so you can upload them if requested.',
        'Check your UC portal message center and physical mail every 2–3 days so you don’t miss a fact-finding deadline.',
        'If PA schedules a phone interview, be free at that time. If something serious comes up, call right away and ask for another time.',
      ],
      troubles: PA_TROUBLES.separation,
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
        'It’s PA’s own guide to what you have to report each week. Knowing that now helps you avoid being paid too much and having to pay it back.',
      timingLabel: 'Anytime this week',
      formCode: 'UCP-1',
      officialLink: {
        label: 'Open the PA UC Handbook (PDF)',
        url: PA_SOURCES.handbook.url,
      },
      troubles: PA_TROUBLES.handbook,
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
      troubles: PA_TROUBLES.severance,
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
        'PA can’t see federal or military pay right away. These papers help it work out what you’re owed sooner.',
      timingLabel: 'Before filing or immediately after',
      formCode: 'SF-8 / SF-50 / DD-214',
      substeps: [
        'Apply right away, even if you don’t have every form yet, and file every week.',
        `Federal civilian employees (UCFE): gather your SF-8, your SF-50, your W-2 and your pay stubs from the last 15 months you worked. Upload them to your claim, or email them to ${UC_EMAIL}.`,
        'Ex-servicemembers (UCX): be in Pennsylvania when you apply. Mail a copy of your DD-214 Member 4 (keep the original) to Federal Programs Unit, Room 604, 651 Boas St., Harrisburg, PA 17121-0044. Or fax it to 717-772-0378.',
      ],
      source: PA_SOURCES.federalPrograms,
      troubles: PA_TROUBLES.federalMilitary,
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
        'A representative can look at your claim, tell you what’s holding it up, and say what to send. If you just wait, you may not find out that something is missing.',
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
      troubles: PA_TROUBLES.callServiceCenter,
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
      title: 'Tip: Get help in person at a PA CareerLink® office',
      summary:
        'PA UC staff meet people face to face at PA CareerLink® offices. The service is called UC Connect. Book a time first, instead of just showing up.',
      whyItMatters:
        'It’s a way to talk to someone about your own claim if you can’t get through by phone, or you’d rather not do this online. The offices also help with job searches for free.',
      timingLabel: 'Optional — helpful if stuck online or by phone',
      phoneInfo: { label: 'Book a visit with PA UC staff', number: VISIT_LINE },
      source: PA_SOURCES.contact,
      officialLink: {
        label: 'Find Your Local PA CareerLink® Office',
        url: 'https://www.pacareerlink.pa.gov',
      },
      troubles: PA_TROUBLES.careerLinkOffice,
      appliesWhen: () => true,
    },

    // --- ONGOING CERTIFICATIONS ---
    {
      id: 'pa-weekly-certification',
      category: 'certification',
      priority: 'critical',
      title: 'File your weekly certification every single week',
      summary:
        `Each claim week runs Sunday through Saturday. File for it any time from the next day, Sunday, until 11 PM that Saturday. File online, or call PAT (Pennsylvania Teleclaims) at ${PAT_LINE}.`,
      whyItMatters:
        'Even if your claim is still pending review or in an unpaid waiting week, keep filing every week! If you stop certifying while waiting and get approved later, you won’t be paid for weeks you skipped.',
      timingLabel: 'Every week, from Sunday to 11 PM Saturday',
      dueDate: { from: 'nextCertification', offsetDays: 0, label: 'Next weekly certification' },
      officialLink: {
        label: 'File Weekly Certification Online',
        url: 'https://benefits.uc.pa.gov',
      },
      phoneInfo: {
        label: 'PAT (Pennsylvania Teleclaims)',
        number: PAT_LINE,
        hours: '24/7 automated phone filing. You need a PIN.',
      },
      source: PA_SOURCES.handbook,
      substeps: [
        `File online at benefits.uc.pa.gov if you can, because PA says it’s fastest. To use the PAT phone line instead, first get a PIN by calling ${HELPLINE}.`,
        'Try to file on Sunday or Monday. That leaves time to fix a problem before 11 PM on Saturday.',
        'Report GROSS earnings (before taxes) for the week you actually WORKED — not the week you were paid.',
        'Always answer honestly whether you were able and available for suitable work.',
        'Keep certifying every week while waiting for a separation decision, severance clearance, or appeal hearing.',
      ],
      troubles: PA_TROUBLES.weeklyCertification,
      appliesWhen: () => true,
    },
    {
      id: 'pa-work-search-log',
      category: 'certification',
      priority: 'high',
      title: 'Start & keep a Weekly Work Search Log (keep for 2 years)',
      summary:
        'Beginning in week 3 of your benefit year, complete 2 job applications + 1 work search activity every week.',
      whyItMatters:
        'You don’t mail the log every week, but PA L&I can audit your claim and ask for proof up to 2 years later. Missing records can trigger an overpayment.',
      timingLabel: 'Starts Week 3 of your claim',
      source: PA_SOURCES.workSearchRule,
      substeps: [
        'Log each job application: date, employer name, contact info/website, job title, how you applied, and outcome.',
        'Log 1 qualifying work search activity (job fair, networking, PA CareerLink® workshop, resume posting, civil service test — or a 3rd job application).',
        'A job interview counts in place of an application or work search activity.',
        'Working part time? In a week when you earn more than your partial benefit credit, 1 application is enough.',
        'You’re excused from work searches if you get your jobs through a union hiring hall and are in good standing. You still have to register with PA CareerLink®.',
        'Store your log safely (digital spreadsheet or printed folder) for 2 years from the start of your claim.',
      ],
      troubles: PA_TROUBLES.workSearch,
      appliesWhen: ({ intake }) => !intake.expectingWrittenRecall,
    },
    {
      id: 'pa-recall-waiver-check',
      category: 'certification',
      priority: 'recommended',
      title: 'Keep written proof of your expected recall / return-to-work date',
      summary:
        'You don’t have to search for work or register with PA CareerLink® if you were laid off for lack of work and your employer gave you a specific return date in writing.',
      whyItMatters:
        'This stops once the date passes or is cancelled. Without a date in writing, you aren’t excused at all, and you could lose benefits for the weeks you didn’t search.',
      timingLabel: 'Keep handy for verification',
      source: PA_SOURCES.workSearchFaq,
      substeps: [
        'Keep a copy of the letter or email that shows the date. PA requires you to have it.',
        `Tell PA UC your return date: ${HELPLINE}.`,
        'If the date passes or is cancelled, start your work searches the next week and register with PA CareerLink®.',
      ],
      troubles: PA_TROUBLES.recall,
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
      source: PA_SOURCES.appealToReferee,
      substeps: [
        'Your notice lists the last day you can appeal. Go by that date if it’s different from ours.',
        'Check the exact "Determination Date" / "Mailing Date" printed on the notice — NOT the day it arrived in your mailbox.',
        'In your appeal statement, state simply that you disagree with the determination and why (keep it factual and concise).',
        'IMPORTANT: Keep filing your weekly certifications every week while waiting for your Referee hearing!',
        'If you disagree with the Referee decision later, you also have 21 calendar days to appeal to the UC Board of Review (and 30 days after that to Commonwealth Court).',
      ],
      troubles: PA_TROUBLES.appeal,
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
        'Make copies of all documents you want the Referee to review and send them to the Referee office by the deadline on the notice. For a phone hearing, that’s at least 5 days before.',
        'Line up any firsthand witnesses if relevant and test your phone signal 15 minutes early.',
      ],
      troubles: PA_TROUBLES.hearing,
      appliesWhen: ({ intake }) => intake.claimStage === 'appealing',
    },
    {
      id: 'pa-request-backdate',
      category: 'phone_appointment',
      priority: 'high',
      title: 'Request backdating directly through PA UC (and write down your reason)',
      summary:
        'You typically cannot backdate a claim or missed week automatically online. File for the current week right away, then call or email the PA UC Service Center to request backdating to your earlier week.',
      whyItMatters:
        'PA only backdates claims in a few situations, usually when it wasn’t your fault that you filed late. Its rules also limit how far back you can go, so ask soon.',
      timingLabel: 'As soon as possible (don’t wait)',
      source: PA_SOURCES.filingFaq,
      phoneInfo: {
        label: 'PA UC Service Center Helpline',
        number: HELPLINE,
        hours: 'Mon–Fri, 8:00 AM – 4:00 PM ET',
      },
      substeps: [
        'Submit your claim for the CURRENT week first so you don’t lose any more time while waiting for backdating review.',
        'Write down the exact Sunday–Saturday week(s) you want backdated and the exact reason you could not file on time.',
        'Save any proof of what prevented you from filing (screenshots of portal errors, phone call logs, doctor’s notes, or HR emails).',
        `Call the PA UC Service Center and write down the rep’s name. Or email ${UC_EMAIL} with “Back Date Request” as the subject, and give the exact date and your reason. Send only one email, because extra ones slow it down.`,
      ],
      phoneScript: [
        'State clearly: "I’m calling to request backdating for my PA UC claim to the week starting [date]."',
        'Give the specific reason you couldn’t file earlier (e.g., portal error, couldn’t get through on the phone, illness, or misleading separation info) and offer to send proof.',
        'Confirm whether any separate determination will be mailed and keep certifying current weeks while waiting.',
      ],
      troubles: PA_TROUBLES.backdate,
      appliesWhen: ({ intake }) => intake.needsBackdate === 'yes',
    },
    {
      id: 'pa-check-overpayment',
      category: 'follow_up_appeal',
      priority: 'high',
      title: 'Check your overpayment balance and what type it is',
      summary:
        'Review your existing overpayment notice on benefits.uc.pa.gov to confirm whether it is classified as non-fault, fault, or fraud. That decides how PA collects it.',
      whyItMatters:
        'PA can take money out of your weekly payments to pay it back. If it wasn’t your fault, that’s up to 1/3 of your weekly benefit rate, or all of it at once if you owe $99 or less. If it was your fault, PA also adds interest, and that 1/3 limit doesn’t apply.',
      timingLabel: 'Check right away (before or while filing)',
      source: PA_SOURCES.overpayments,
      officialLink: {
        label: 'View Overpayment Details on PA UC Portal',
        url: 'https://benefits.uc.pa.gov',
      },
      substeps: [
        'Sign in to benefits.uc.pa.gov and look for your overpayment. Check how much is left and which type it is. If you can’t find it, call PA UC.',
        'If your notice says “non-fault non-recoupable,” PA won’t take it out of your future payments.',
        'You can pay part or all of it online at any time. PA has no formal payment plans, and no waivers for regular state benefits.',
        'Still file every week you’re eligible. Money PA holds back for the overpayment lowers what you owe.',
      ],
      troubles: PA_TROUBLES.overpayment,
      appliesWhen: ({ intake }) => intake.overpaymentStatus !== 'none',
    },
    {
      id: 'pa-taxes-1099g',
      category: 'follow_up_appeal',
      priority: 'recommended',
      title: 'Decide whether to withhold 10% federal tax from benefits',
      summary:
        'You owe federal income tax on unemployment benefits. You can have 10% withheld by choosing it on your PA UC dashboard. Pennsylvania doesn’t tax these benefits. If you live in another state, check that state’s rules.',
      whyItMatters:
        'Withholding now helps avoid a surprise tax bill next spring when you receive Form 1099-G.',
      timingLabel: 'Optional — inside portal settings',
      formCode: '1099-G',
      source: PA_SOURCES.stateTax,
      troubles: PA_TROUBLES.taxes,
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
        'You can work part time and still get some benefits. Each week, PA adds your weekly benefit rate and your partial benefit credit, then subtracts what you earned before taxes. You’re paid what’s left, up to your weekly benefit rate.',
      tip: 'Report your GROSS wages (before taxes) for the Sunday–Saturday week you did the work, not the week you were paid.',
      source: PA_SOURCES.partialBenefits,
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
      source: PA_SOURCES.eligibility,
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
        'PA denies benefits if you failed or refused a workplace drug or alcohol test, unless you can show that the test was unlawful, broke a union agreement, or was wrong.',
      tip: 'Keep a copy of the testing policy, your test results, any union agreement, and papers for any prescriptions.',
      source: PA_SOURCES.eligibility,
      appliesWhen: ({ intake }) => intake.separationReason === 'fired_drug_test',
    },
    {
      id: 'pa-flag-performance-fit',
      severity: 'positive',
      title: 'Performance / "Not a Good Fit" is often NOT willful misconduct',
      detail:
        'Under PA UC law, struggling to meet quotas, making honest mistakes, or simply not being a good fit — despite working to the best of your ability — generally does NOT count as disqualifying willful misconduct. It can count if your employer shows that you were able to do the work, but didn’t, even after warnings.',
      tip: 'Be ready to explain clearly that you performed the job to the best of your ability and note any lack of training or warnings.',
      source: PA_SOURCES.eligibility,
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
        'Even if your employer didn’t tell you why you were let go, you can and should file right away. PA UC will ask your employer for the reason, and you can give your side.',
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
      source: PA_SOURCES.eligibility,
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
        'If you work for a school or university and have "reasonable assurance" that you’ll be back after a break, you usually can’t get benefits for that break. This rule doesn’t apply if you work for an outside company, such as a bus or cafeteria contractor.',
      tip: 'If you work for a contractor, answer “No” when PA asks about reasonable assurance. Do tell PA if your employer gave you a return date. If you work for the school itself, keep any notice about whether your job continues next term.',
      source: PA_SOURCES.claimTiming,
      appliesWhen: ({ intake }) => intake.workedForSchool,
    },
    {
      id: 'pa-flag-pension',
      severity: 'info',
      title: 'How a pension affects your benefits',
      detail:
        'PA can deduct a pension from an employer in your base year. It takes 100% of the weekly amount if your employer paid for all of it, or 50% if you paid in too. Social Security and Railroad Retirement aren’t deducted.',
      tip: 'If you take a lump sum, PA doesn’t deduct it if you move it into an IRA or another eligible retirement plan within 60 days.',
      source: PA_SOURCES.eligibility,
      appliesWhen: ({ intake }) => intake.receivingPension,
    },
    {
      id: 'pa-flag-workers-comp',
      severity: 'info',
      title: 'Tell PA about your Workers’ Compensation',
      detail:
        'Answer PA’s questions about these payments when you apply. You also have to be able to work, and available for it, in every week you claim.',
      tip: 'Were you hurt at work, and does your Form UC-44F say you didn’t earn enough? Appeal by its deadline, and ask PA to use the year before your injury instead.',
      source: PA_SOURCES.eligibility,
      appliesWhen: ({ intake }) => intake.receivingWorkersComp,
    },
    {
      id: 'pa-flag-backdate',
      severity: 'caution',
      title: 'Backdating requires approval — file for this week first',
      detail:
        'Backdating is NOT automatic. PA’s rules only allow it for certain reasons, such as your own illness, a serious illness or death in your immediate family, a mistake by PA UC, or its website failing on the last day you could file. Forgetting, or not knowing the rules, isn’t on the list.',
      tip: 'Always file your claim for the current week immediately — even while requesting backdating — so you stop losing additional weeks. Save any screenshots, phone logs, or notes that prove why you filed late.',
      source: PA_SOURCES.lateFiling,
      appliesWhen: ({ intake }) => intake.needsBackdate !== 'no',
    },
    {
      id: 'pa-flag-overpayment',
      severity: 'caution',
      title: 'Existing overpayment will affect how PA pays your weekly benefits',
      detail:
        'If it wasn’t your fault, PA takes up to 1/3 of your weekly benefit rate each week, or all of it at once if you owe $99 or less. If it was your fault, that limit doesn’t apply, and PA adds interest. Lying on a claim can also bring penalty weeks, when you’re paid nothing and your balance doesn’t go down.',
      tip: 'Keep filing your weekly certifications. You have to file a week for it to pay down what you owe, or to count as a penalty week. If you think the overpayment is wrong, appeal by the deadline on the notice.',
      source: PA_SOURCES.overpayments,
      appliesWhen: ({ intake }) => intake.overpaymentStatus !== 'none',
    },
    {
      id: 'pa-flag-reopen-or-new',
      severity: 'info',
      title: 'Should you reopen your claim, or file a new one?',
      detail:
        'Reopen it if your 52-week benefit year hasn’t ended. That’s true even if you’ve had another job since then and lost it. If your benefit year has ended, file a new claim instead.',
      tip: 'You only have one unpaid waiting week in each benefit year. If you’ve already had yours, you won’t have another when you reopen.',
      source: PA_SOURCES.reopenPage,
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
      whereToFind: 'Your mail, or your messages on the PA UC portal.',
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
      whyNeeded: 'Proves who you are when PA UC sends you to ID.me.',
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
      label: 'Social Security card and work authorization papers (front and back)',
      whyNeeded: WORK_PAPERS,
      whereToFind: WORK_PAPERS_PLACES,
      requirement: 'essential',
      appliesWhen: (ctx) => beforeDecision(ctx) && ctx.intake.workAuthorization === 'work_authorized',
    },
    {
      id: 'doc-work-auth-if-needed',
      label: 'Work authorization papers, if you aren’t a U.S. citizen',
      whyNeeded: WORK_PAPERS,
      whereToFind: WORK_PAPERS_PLACES,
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
      whyNeeded: 'You need these to set up direct deposit, so you don’t have to wait for a debit card.',
      whereToFind: 'Checkbook or online banking app (do NOT enter here).',
      requirement: 'helpful',
      appliesWhen: (ctx) =>
        beforeDecision(ctx) && ctx.intake.prefersDirectDeposit !== 'debit_card',
    },
    {
      id: 'doc-separation-letter',
      label: 'Termination / layoff notice or written recall letter',
      whyNeeded: 'Shows PA when and why the job ended, or when you’re due back.',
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
      label: 'SF-8, SF-50, W-2 & pay stubs (federal) or DD-214 Member 4 (military)',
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
