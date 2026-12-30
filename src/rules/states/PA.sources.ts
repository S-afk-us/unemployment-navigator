import type { SourceCitation } from '../schema'
import { LEGAL_AID } from './commonSources'

export const PA_SOURCES = {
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
  eligibility: {
    label: 'PA L&I — Eligibility Information',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/benefit-guide/eligibility-information',
    verifiedDate: '2026-12',
    topic: 'Fired, quit, school jobs, pensions & self-employment',
  },
  partialBenefits: {
    label: 'PA L&I — Working Part-Time (Partial Benefit Credit)',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/benefit-guide/partial-benefit-credit',
    verifiedDate: '2026-12',
    topic: 'Part-time pay',
  },
  filingFaq: {
    label: 'PA L&I — Filing for Unemployment FAQs',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/using-the-uc-system/claimant-faqs/filing-for-unemployment-compensation-faqs',
    verifiedDate: '2026-12',
    topic: 'Where to file, backdating & work papers',
  },
  claimTiming: {
    label: 'PA L&I — Important UC Claimant Information',
    url: 'https://www.pa.gov/agencies/dli/departments-offices/workers-and-employers/office-of-unemployment-compensation/important-information',
    verifiedDate: '2026-12',
    topic: 'When to open or reopen a claim',
  },
  reopenPage: {
    label: 'PA.gov — Reopen an Existing Unemployment Claim',
    url: 'https://www.pa.gov/services/dli/reopen-an-existing-unemployment-compensation-claim',
    verifiedDate: '2026-12',
    topic: 'Who should reopen a claim',
  },
  workSearchRule: {
    label: '34 Pa. Code § 65.11 (Work Search & Registration)',
    url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/034/chapter65/s65.11.html&d=',
    verifiedDate: '2026-12',
    topic: 'Weekly work search rules',
  },
  federalPrograms: {
    label: 'PA L&I — Federal Unemployment Programs',
    url: 'https://www.pa.gov/agencies/dli/programs-services/unemployment/federal-programs',
    verifiedDate: '2026-12',
    topic: 'Federal and military jobs',
  },
  federalCivilian: {
    label: 'PA L&I — Benefits for Federal Civilian Employees (UCFE)',
    url: 'https://www.pa.gov/agencies/dli/programs-services/unemployment/federal-programs/federal-civilian-employees-ucfe',
    verifiedDate: '2026-12',
    topic: 'Federal job papers',
  },
  military: {
    label: 'PA L&I — Benefits for Ex-Service Members (UCX)',
    url: 'https://www.pa.gov/agencies/dli/programs-services/unemployment/federal-programs/ex-service-member-ucx',
    verifiedDate: '2026-12',
    topic: 'Military papers',
  },
  stateTax: {
    label: 'PA Dept. of Revenue — What Counts as Taxable Pay',
    url: 'https://www.pa.gov/agencies/revenue/forms-and-publications/pa-personal-income-tax-guide/gross-compensation',
    verifiedDate: '2026-12',
    topic: 'Pennsylvania income tax',
  },
  careerLink: {
    label: 'PA CareerLink® — Official Workforce Portal',
    url: 'https://www.pacareerlink.pa.gov',
    verifiedDate: '2026-12',
    topic: 'Work-search & 30-day registration',
  },
  handbook: {
    label: 'PA Unemployment Compensation Handbook (Form UCP-1)',
    url: 'https://www.pa.gov/content/dam/copapwp-pagov/en/dli/documents/uc/ucp-forms/ucp-1.pdf',
    verifiedDate: '2026-12',
    topic: 'Signing in, missed weeks & staying eligible',
  },
  identity: {
    label: 'PA L&I — Identity Verification with ID.me',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/identity-verification-with-id-me-',
    verifiedDate: '2026-12',
    topic: 'Proving who you are',
  },
  reopen: {
    label: 'PA L&I — How to Reopen an Unemployment Claim',
    url: 'https://www.pa.gov/content/dam/copapwp-pagov/en/dli/documents/uc/uc-benmod/reopen-uc-claim.pdf',
    verifiedDate: '2026-12',
    topic: 'Reopening a claim',
  },
  troubleshooting: {
    label: 'PA L&I — What’s Wrong with My Unemployment Claim?',
    url: 'https://www.pa.gov/content/dam/copapwp-pagov/en/dli/documents/uc/uc-troubleshooting-guide.pdf',
    verifiedDate: '2026-12',
    topic: 'Late letters & payments',
  },
  lateFiling: {
    label: '34 Pa. Code § 65.43a (Late Filing)',
    url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/034/chapter65/s65.43a.html&d=',
    verifiedDate: '2026-12',
    topic: 'Reasons PA accepts for filing late',
  },
  workSearchFaq: {
    label: 'PA L&I — Work Search & Job Registration FAQs',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/using-the-uc-system/claimant-faqs/work-search-job-registration-faqs',
    verifiedDate: '2026-12',
    topic: 'Missed registration or work searches',
  },
  appeal: {
    label: 'PA.gov — Appeal an Unemployment Compensation Decision',
    url: 'https://www.pa.gov/services/dli/appeal-an-unemployment-compensation-decision--claimants-',
    verifiedDate: '2026-12',
    topic: 'Appeals & wage protests',
  },
  appealFaq: {
    label: 'PA L&I — Benefit Appeal FAQs',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/using-the-uc-system/claimant-faqs/appeal-information-faqs',
    verifiedDate: '2026-12',
    topic: 'Late appeals & hearings',
  },
  appealToReferee: {
    label: 'PA L&I — Appealing a Determination to a UC Referee',
    url: 'https://www.pa.gov/agencies/dli/programs-services/unemployment/appeals/appealing-a-determination-to-a-uc-referee',
    verifiedDate: '2026-12',
    topic: 'How to appeal',
  },
  missedHearing: {
    label: '34 Pa. Code § 101.24 (Reopening a Hearing)',
    url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/034/chapter101/s101.24.html&d=',
    verifiedDate: '2026-12',
    topic: 'Missed hearings',
  },
  phoneHearing: {
    label: '34 Pa. Code § 101.131 (Remote Hearings)',
    url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/034/chapter101/s101.131.html&d=',
    verifiedDate: '2026-12',
    topic: 'Hearings by phone or video',
  },
  directDeposit: {
    label: 'PA L&I — Direct Deposit FAQs',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/using-the-uc-system/claimant-faqs/direct-deposit-faqs',
    verifiedDate: '2026-12',
    topic: 'Direct deposit',
  },
  debitCard: {
    label: 'PA L&I — Debit Card FAQs',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/using-the-uc-system/claimant-faqs/debit-card-faqs',
    verifiedDate: '2026-12',
    topic: 'Debit cards',
  },
  overpayments: {
    label: 'PA L&I — Overpayment of Benefits',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/overpayment-of-benefits',
    verifiedDate: '2026-12',
    topic: 'How PA collects overpayments',
  },
  overpaymentFaq: {
    label: 'PA L&I — Online Overpayments FAQs',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/using-the-uc-system/claimant-faqs/online-overpayments-faqs',
    verifiedDate: '2026-12',
    topic: 'Paying back an overpayment',
  },
  fraud: {
    label: 'PA L&I — Fraud FAQs',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/using-the-uc-system/claimant-faqs/fraud-faqs',
    verifiedDate: '2026-12',
    topic: 'Stolen payments & identity theft',
  },
  taxForm: {
    label: 'PA L&I — 1099-G FAQs',
    url: 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/using-the-uc-system/claimant-faqs/1099-g-faqs',
    verifiedDate: '2026-12',
    topic: 'Tax forms & withholding',
  },
  federalRecords: {
    label: '20 CFR § 609.6 (Federal Employees’ Records)',
    url: 'https://www.ecfr.gov/current/title-20/section-609.6',
    verifiedDate: '2026-12',
    topic: 'Missing federal job records',
  },
  militaryRecords: {
    label: 'National Archives — Request Military Service Records',
    url: 'https://www.archives.gov/veterans/military-service-records',
    verifiedDate: '2026-12',
    topic: 'Replacing a lost DD-214',
  },
  combinedWages: {
    label: '20 CFR § 616.7 (Combined-Wage Claims)',
    url: 'https://www.ecfr.gov/current/title-20/section-616.7',
    verifiedDate: '2026-12',
    topic: 'Cancelling a combined claim',
  },
  legalAid: LEGAL_AID,
  irsPayments: {
    label: 'IRS — Payment Plans',
    url: 'https://www.irs.gov/payments/payment-plans-installment-agreements',
    verifiedDate: '2026-12',
    topic: 'Taxes you can’t pay in full',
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
export const HELPLINE = '1-888-313-7284'
export const PAT_LINE = '1-888-255-4728'
export const VIRTUAL_ASSISTANT = '1-833-755-0882'
export const SPANISH_CERTIFICATION_LINE = '1-877-888-8104'
/** Books a visit with UC staff at a PA CareerLink office. */
export const VISIT_LINE = '1-855-284-8545'
export const FRAUD_LINE = '1-800-692-7469'
export const UC_EMAIL = 'uchelp@pa.gov'
// Sources, checked 2026-12-30: the direct deposit and debit card FAQs above.
export const TREASURY_LINE = '1-877-869-1956'
export const DEBIT_CARD_LINE = '1-888-292-0059'
