import type { Trouble } from '../schema'
import {
  DEBIT_CARD_LINE,
  FRAUD_LINE,
  HELPLINE,
  PA_SOURCES,
  PAT_LINE,
  TREASURY_LINE,
  UC_EMAIL,
  VISIT_LINE,
} from './PA.sources'

/**
 * What can go wrong with each Pennsylvania step, and how to get back on track.
 * Checked 2026-12-30 against the source on each entry. An entry without a source is general advice.
 */
export const PA_TROUBLES = {
  fileOnline: [
    {
      problem: 'You can’t sign in, or you’re locked out',
      fix: `Choose “Retrieve User Name or Password” on the sign-in page. If you applied by phone, PA already made you an account, so reset that one instead of making another. If you’re locked out, wait as long as the message says. Still stuck? Call ${HELPLINE}.`,
      source: PA_SOURCES.handbook,
    },
    {
      problem: 'Your sign-in code never comes',
      fix: `Check your spam folder, then ask for a new code. If your phone number has changed, only UC staff can update it, so call ${HELPLINE}.`,
      source: PA_SOURCES.troubleshooting,
    },
    {
      problem: 'ID.me can’t confirm who you are',
      fix: `Take the video call if ID.me offers it, or ask to do it in person. Don’t make a second ID.me account. If your ID doesn’t match the name or address on your claim, call ${HELPLINE} to fix your claim.`,
      source: PA_SOURCES.identity,
    },
    {
      problem: 'You missed the week you meant to apply',
      fix: `Apply today, because PA counts your claim from the week you apply. Then call ${HELPLINE} and ask them to backdate it. PA only accepts certain reasons, such as an illness, or its website failing on the last day you could file. Save anything that proves yours.`,
      source: PA_SOURCES.lateFiling,
    },
  ],
  reopen: [
    {
      problem: 'You can’t get into your old account',
      fix: `Don’t make a new one. Choose “Retrieve User Name or Password” on the sign-in page. You’ll need the email address that’s on your claim. If you can’t use that email any more, call ${HELPLINE}.`,
      source: PA_SOURCES.handbook,
    },
    {
      problem: 'You reopened too early or too late',
      fix: `Call ${HELPLINE} either way. If you reopened before your first week without work, staff have to move the start date. If you waited too long, ask them to backdate it. PA decides, and your reason has to be one its rules allow.`,
      source: PA_SOURCES.reopen,
    },
    {
      problem: 'The website won’t let you reopen',
      fix: `Check the benefit year end date on your dashboard. If it has passed, file a new claim instead. If it hasn’t, call ${HELPLINE} this week, so you don’t lose the week.`,
      source: PA_SOURCES.handbook,
    },
  ],
  careerLink: [
    {
      problem: 'You missed the 30-day deadline',
      fix: 'Register today, because you can still be paid for later weeks. If you register on a Sunday, that week can count. If you register from Monday to Saturday, it starts with the next week. Keep filing your weekly certifications.',
      source: PA_SOURCES.workSearchFaq,
    },
    {
      problem: 'You registered, but PA says you didn’t',
      fix: `On your PA CareerLink® dashboard, find “UC Registration Compliance.” If it says “Incomplete,” finish your profile. If it says “Completed,” print the confirmation and call ${HELPLINE}. It can take a week to show up, and your name and mailing address must match your claim.`,
      source: PA_SOURCES.workSearchFaq,
    },
    {
      problem: 'It says you may already have an account',
      fix: 'That doesn’t mean you’re registered. Ask your local PA CareerLink® office to help you get into the old account.',
      source: PA_SOURCES.workSearchFaq,
    },
  ],
  directDeposit: [
    {
      problem: 'The bank account is wrong, closed or not yours',
      fix: `Call the PA Treasury at ${TREASURY_LINE} right away, then PA UC at ${HELPLINE}. If someone else changed your account, also report fraud at ${FRAUD_LINE}.`,
      source: PA_SOURCES.directDeposit,
    },
    {
      problem: 'You set it up, but got a debit card',
      fix: 'Keep the card and activate it. Your first few payments may go there while direct deposit is being set up.',
      source: PA_SOURCES.troubleshooting,
    },
  ],
  combinedWages: [
    {
      problem: 'Your wages from another state are missing',
      fix: `PA has to ask the other state for them, which can take several weeks. When your Form UC-44F comes, check that they’re on it. If they aren’t, call ${HELPLINE} and file a wage protest within 21 days of the date on the form.`,
      source: PA_SOURCES.troubleshooting,
    },
    {
      problem: 'You already filed in two states',
      fix: 'Tell both states right away that it was a mistake, and ask which claim to keep. Don’t claim the same week from both.',
      source: PA_SOURCES.troubleshooting,
    },
    {
      problem: 'Combining your wages left you worse off',
      fix: `You can cancel a combined claim, but only before the appeal deadline on your wage decision. You’d also have to pay back what it already paid you. Ask what you’d get from each state first: call ${HELPLINE}.`,
      source: PA_SOURCES.combinedWages,
    },
  ],
  wageDecision: [
    {
      problem: 'A job or some wages are missing or wrong',
      fix: `Call ${HELPLINE} right away. Then file a wage protest within 21 days of the date on the form: sign in, open “Unemployment Services,” and choose “File a Wage Protest.” Add your pay stubs or W-2s. If the 21 days have passed, still file, and say why it’s late.`,
      source: PA_SOURCES.appeal,
    },
    {
      problem: 'It says you don’t qualify',
      fix: 'Check for missing jobs first, including any in another state, and file a wage protest if you find one. If the numbers are right, ask PA UC whether you’d qualify if you applied later. Your base year moves forward each January, April, July and October.',
      source: PA_SOURCES.troubleshooting,
    },
    {
      problem: 'It hasn’t come',
      fix: `Check your messages on benefits.uc.pa.gov. It can take 3 to 5 weeks or more if you worked in another state, for the federal government or in the military. If that isn’t you, or you’ve moved, call ${HELPLINE}.`,
      source: PA_SOURCES.troubleshooting,
    },
  ],
  separation: [
    {
      problem: 'You missed the deadline to answer, or PA’s phone call',
      fix: `Call ${HELPLINE} today and ask if you can still give your side. PA’s calls can show up as “Commonwealth of Pennsylvania” or “COPA.” If PA decides without hearing from you, you can appeal.`,
      source: PA_SOURCES.handbook,
    },
    {
      problem: 'You made a mistake in your answers',
      fix: `Tell PA UC as soon as you notice. Email ${UC_EMAIL} so you have a copy, say which answer was wrong, and give the right one.`,
      source: PA_SOURCES.contact,
    },
    {
      problem: 'Your employer tells a different story',
      fix: 'Stick to dates and facts, and send whatever backs them up. If PA sides with your employer, you have 21 days from the date on the decision to appeal. You can bring witnesses to the hearing.',
      source: PA_SOURCES.handbook,
    },
  ],
  handbook: [
    {
      problem: 'You broke a rule you didn’t know about',
      fix: `Tell PA UC now, before they find it: call ${HELPLINE} or email ${UC_EMAIL}. You may have to pay some money back. The penalties for fraud are for doing it on purpose.`,
      source: PA_SOURCES.handbook,
    },
    {
      problem: 'It’s hard to read, or not in your language',
      fix: `Call ${HELPLINE} for free help in your language, or to ask for changes that help with a disability.`,
      source: PA_SOURCES.handbook,
    },
  ],
  severance: [
    {
      problem: 'You left it out, or gave the wrong amount',
      fix: `Call ${HELPLINE} or email ${UC_EMAIL} as soon as you notice, and have your agreement ready. If PA pays you too much, you’ll have to pay it back.`,
      source: PA_SOURCES.contact,
    },
    {
      problem: 'Your employer won’t give you the paperwork',
      fix: 'File your claim anyway. Email HR to ask for the total, the dates and how it’s paid, and keep a copy. Give PA what you know now, and send the rest when you get it.',
    },
    {
      problem: 'PA held back more weeks than you expected',
      fix: 'Ask PA UC how it worked out the weeks. Only severance above the yearly limit should count. If the numbers are wrong, appeal within 21 days of the date on the decision, and keep filing every week.',
      source: PA_SOURCES.severance,
    },
  ],
  federalMilitary: [
    {
      problem: 'Your federal agency hasn’t sent your records',
      fix: `Agencies get 12 days to answer. After that, PA can use your own signed statement, with proof such as your SF-50 or W-2. Call ${HELPLINE} and offer to send them.`,
      source: PA_SOURCES.federalRecords,
    },
    {
      problem: 'You can’t find your DD-214',
      fix: 'File your claim now, and don’t wait for the form. You can get a free copy from the National Archives online at vetrecs.archives.gov, or call 1-314-801-0800.',
      source: PA_SOURCES.militaryRecords,
    },
    {
      problem: 'Your records are wrong',
      fix: 'For a federal job, tell PA UC what’s wrong and ask them to have the agency check again. For the military, ask your service branch to correct them. The National Archives can’t.',
      source: PA_SOURCES.federalRecords,
    },
  ],
  callServiceCenter: [
    {
      problem: 'You can’t get through',
      fix: `Email ${UC_EMAIL} with your full name, the last 4 digits of your Social Security Number (never the whole number) and what you need. You can also chat on uc.pa.gov, or book a visit with UC staff at a PA CareerLink® office: ${VISIT_LINE}.`,
      source: PA_SOURCES.contact,
    },
    {
      problem: 'You called, but nothing has changed',
      fix: `Call back with the date and name from your last call, and ask what’s still open. If that doesn’t work, book a visit with UC staff at ${VISIT_LINE}. Your state representative’s office may also be able to ask PA UC about your claim.`,
      source: PA_SOURCES.contact,
    },
    {
      problem: 'Someone calls you, and it feels like a scam',
      fix: `Hang up and call ${HELPLINE} yourself. Real calls can show up as “Commonwealth of Pennsylvania” or “COPA,” but caller ID can be faked.`,
      source: PA_SOURCES.handbook,
    },
  ],
  careerLinkOffice: [
    {
      problem: 'Nobody there can help with your claim',
      fix: `Ask for a visit with PA UC staff, not just PA CareerLink® staff. You can book one at ${VISIT_LINE}, and they’ll text or email you a reminder.`,
      source: PA_SOURCES.contact,
    },
    {
      problem: 'You can’t get to an office',
      fix: `Call ${HELPLINE}, email ${UC_EMAIL}, or chat on uc.pa.gov. All three are open to anyone with a PA claim.`,
      source: PA_SOURCES.contact,
    },
  ],
  weeklyCertification: [
    {
      problem: 'You missed a week',
      fix: `Sign in now. If your claim has gone inactive, reopen it this week, then file every week from here. If the week you missed isn’t offered online, call ${HELPLINE} and ask for it. PA can say no unless your reason is one its rules allow, such as an illness.`,
      source: PA_SOURCES.handbook,
    },
    {
      problem: 'You gave a wrong answer or left out pay',
      fix: `You can’t change your answers after you send them. Call ${HELPLINE} or email ${UC_EMAIL} right away, and say which week and what the right answer is. It’s much better to tell them than to have them find it.`,
      source: PA_SOURCES.contact,
    },
    {
      problem: 'You filed, but no money came',
      fix: `Your first week isn’t paid. After that, check your messages for something PA needs from you, and check your debit card. Part-time pay can also bring a week down to $0. If none of that explains it, call ${HELPLINE}.`,
      source: PA_SOURCES.troubleshooting,
    },
    {
      problem: 'Your debit card is lost, stolen or never came',
      fix: `If it’s lost or stolen, call the card company at ${DEBIT_CARD_LINE}. If it never came, look for a plain envelope that says “MY BANKING DIRECT.” Then call ${HELPLINE} to check your mailing address.`,
      source: PA_SOURCES.debitCard,
    },
    {
      problem: 'The website or phone line isn’t working',
      fix: `Try the other one: benefits.uc.pa.gov, or PAT at ${PAT_LINE}. For PAT you need a PIN, which you get by calling ${HELPLINE}. You have until 11 PM on Saturday. Take a screenshot of any error, in case you end up filing late.`,
      source: PA_SOURCES.handbook,
    },
  ],
  workSearch: [
    {
      problem: 'You didn’t do your searches one week',
      fix: 'Say so when you certify. You may not be paid for that week, but it doesn’t end your claim. Do your searches the next week and you can be paid again.',
      source: PA_SOURCES.workSearchFaq,
    },
    {
      problem: 'You lost your log, or never kept one',
      fix: 'Rebuild it today from your emails, job site accounts, texts and calendar. Then write down each search as you do it. If PA asks and you can’t show your searches, you may have to pay money back.',
      source: PA_SOURCES.workSearchFaq,
    },
    {
      problem: 'PA says you didn’t search enough',
      fix: 'Send your log by the date on the letter. If PA still says no and you disagree, appeal within 21 days of the date on the decision.',
      source: PA_SOURCES.appeal,
    },
    {
      problem: 'Something serious keeps you from searching',
      fix: `Call ${HELPLINE} and ask for the work search waiver form. Keep searching until they say yes. Be careful how you explain it: if the reason means you can’t work at all right now, you may not qualify for benefits while that lasts.`,
      source: PA_SOURCES.workSearchFaq,
    },
  ],
  recall: [
    {
      problem: 'Your return date passed, or was cancelled',
      fix: `You’re no longer excused. Start your work searches next week, register with PA CareerLink® now, and tell PA UC at ${HELPLINE}.`,
      source: PA_SOURCES.workSearchFaq,
    },
    {
      problem: 'Your employer won’t put the date in writing',
      fix: 'Then you aren’t excused yet. Do the weekly work searches, and register with PA CareerLink® within 30 days of filing. You can still ask your employer to confirm the date by email.',
      source: PA_SOURCES.handbook,
    },
    {
      problem: 'You skipped searches, but weren’t excused',
      fix: `Call ${HELPLINE}, explain what happened, and start searching this week. You may lose the weeks you skipped, but not the ones after.`,
      source: PA_SOURCES.workSearchFaq,
    },
  ],
  appeal: [
    {
      problem: 'You missed the 21 days',
      fix: 'Appeal today anyway, and say why it’s late. A Referee decides whether to accept it, and may hold a hearing about that first. Save anything that proves your reason, such as an envelope with a late postmark.',
      source: PA_SOURCES.appealFaq,
    },
    {
      problem: 'You aren’t sure your appeal went through',
      fix: `Online, look for “Appeal Successfully Filed.” If you don’t see it, send your appeal another way right away. By mail, ask the post office for a postmark and a receipt. PA should then send you a letter saying it has your appeal. If it doesn’t come, call ${HELPLINE}.`,
      source: PA_SOURCES.appealToReferee,
    },
    {
      problem: 'You can’t appeal online',
      fix: 'Hand it in at a PA CareerLink® office, or mail it to Mail Processing Unit, Claimant Appeals, 651 Boas Street, 5th Floor, Harrisburg, PA 17121. You can also email UCAppeals@pa.gov or fax 855-728-2329. Keep proof of the date.',
      source: PA_SOURCES.appealToReferee,
    },
    {
      problem: 'You don’t want to do this alone',
      fix: 'Free or low-cost legal help is available in many areas, often based on income. Start at usa.gov/legal-aid. Send your appeal first, because the deadline doesn’t wait for a lawyer.',
      source: PA_SOURCES.legalAid,
    },
  ],
  hearing: [
    {
      problem: 'You missed your hearing',
      fix: 'Write to the Referee’s office on your notice today. Ask to reopen the hearing, and say why you missed it. If the decision has already come, your letter must arrive or be postmarked within 21 days of its date.',
      source: PA_SOURCES.missedHearing,
    },
    {
      problem: 'You can’t make the date',
      fix: 'Write to the Referee’s office right away, with your docket number and your reason. Unless they tell you it has moved, plan to be there.',
      source: PA_SOURCES.appealFaq,
    },
    {
      problem: 'The phone call drops, or never comes',
      fix: 'Call the Referee’s office on your notice right away. The Referee has to wait at least 10 minutes for you.',
      source: PA_SOURCES.phoneHearing,
    },
    {
      problem: 'You lost',
      fix: 'You can appeal to the UC Board of Review within 21 days of the date on the decision. The decision explains how. Keep filing every week, because you’re only paid for weeks you filed.',
      source: PA_SOURCES.appeal,
    },
  ],
  backdate: [
    {
      problem: 'PA said no',
      fix: 'You can appeal within 21 days of the date on the decision. Say what stopped you from filing on time, and send proof. Keep filing for the current weeks.',
      source: PA_SOURCES.appealToReferee,
    },
    {
      problem: 'You don’t know if your reason counts',
      fix: 'Ask anyway, because PA decides. Its rules allow extra time for things like your own illness, a serious illness or death in your immediate family, a mistake by PA UC, or its website failing on the last day you could file. Not knowing the rules isn’t on the list.',
      source: PA_SOURCES.lateFiling,
    },
    {
      problem: 'You haven’t heard back',
      fix: `Call ${HELPLINE} and ask where your request is. If you asked by email, don’t send it again, because PA asks for only one.`,
      source: PA_SOURCES.contact,
    },
  ],
  overpayment: [
    {
      problem: 'You can’t afford to pay it back',
      fix: `Pay what you can, when you can, on benefits.uc.pa.gov. PA has no formal payment plans or hardship program for regular benefits. It can waive some overpayments from federal programs, such as PUA and PEUC, so call ${HELPLINE} if yours is one of those.`,
      source: PA_SOURCES.overpaymentFaq,
    },
    {
      problem: 'You think it’s wrong',
      fix: `Call ${HELPLINE} right away and ask how they worked it out. If you still disagree, appeal by the deadline on the notice. Don’t wait for a call back if that date is close.`,
      source: PA_SOURCES.overpayments,
    },
    {
      problem: 'PA says it was your fault, and it wasn’t',
      fix: 'Appeal by the deadline on the notice, and explain what happened. It’s worth doing: with a “fault” overpayment, PA adds interest, collects for longer and can take your tax refund.',
      source: PA_SOURCES.overpayments,
    },
  ],
  taxes: [
    {
      problem: 'Your 1099-G is wrong, or never came',
      fix: `PA sends it by January 31. You can also find it online: open “My Messages,” then the Message Center. If the amount is wrong, call ${HELPLINE} and ask for a corrected form.`,
      source: PA_SOURCES.taxForm,
    },
    {
      problem: 'You got a 1099-G for benefits you never had',
      fix: `Someone may have used your name. Report it at ${FRAUD_LINE}. Still file your taxes on time, and count only the income you really had.`,
      source: PA_SOURCES.taxForm,
    },
    {
      problem: 'You owe tax and can’t pay it',
      fix: 'File your return on time anyway, because there’s a separate penalty for not filing. Then ask the IRS for a payment plan at irs.gov/payments. To owe less next time, turn on the 10% withholding on your PA UC dashboard.',
      source: PA_SOURCES.irsPayments,
    },
  ],
} satisfies Record<string, Trouble[]>
