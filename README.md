# ClaimPath — Unemployment Filing Action Guide (PA + Multi-State)

ClaimPath helps people navigate unemployment filing step by step. Users enter non-sensitive details about their location, work history across states, employer, and reason for separation, and ClaimPath builds a personalized action plan: where to file, forms to expect, phone numbers & scripts, deadlines, documents to gather, and eligibility heads-up notes.

## Key Features
- **Privacy-first local-only MVP**: Everything stays on the person's device: in the browser's `localStorage` on the website, and in the phone's own app storage in the apps. No backend, no accounts, and explicit reminders never to enter SSNs, bank numbers, or passwords.
- **Pluggable Multi-State Rules Engine**: Pennsylvania (`PA`) ships with a full rulepack (`src/rules/states/PA.ts`), while neighboring states (`NJ`, `NY`, `OH`, `DE`, `MD`, `WV`, `VA`) are wired for interstate routing and Combined Wage Claim (CWC) detection.
- **Dynamic Base-Year & Deadline Calculator**: Computes the standard base-year quarter window (first 4 of the last 5 completed quarters), PA CareerLink® 30-day registration deadline, waiting week, weekly certifications, and weekend-adjusted PA 21-day appeal deadlines.
- **Printable Action Packet & Phone Prep Kit**: Print (website) or save and share a PDF (apps, built in `src/pdf/`) including the checklist, document list, tailored phone call script, questions to ask, and a writable call log table.
- **Help when something goes wrong**: Every step lists common problems, such as a missed week or a missed deadline, and how to get back on track.
- **Reminders (apps only)**: Phone alerts for weekly certifications and before each deadline (`src/rules/reminders.ts`). They are set on the phone itself, with no server, and their wording never says what they're for, because anyone can read a lock screen.
- **State Rules page**: Lets anyone look up each state's deadlines, links, phone numbers, and possible steps. It is public, so keep developer notes in this README instead.

## Running Locally
```powershell
npm install
npm run dev
```

To run the tests:
```powershell
npm test
```

To build for production:
```powershell
npm run build
npm run preview
```

## Phone Apps
The iPhone and Android apps are this same web app inside [Capacitor](https://capacitorjs.com). Their projects are in `ios/` and `android/`, and shared settings are in `capacitor.config.ts`. You need Node 24 or newer.

After changing the web app, copy it into the app projects:
```powershell
npm run app:android
npm run app:ios
```

- **Android**: open the `android` folder in Android Studio to run the app.
- **iPhone**: building needs a Mac with Xcode. Run `npm run app:ios` there too. Windows stops at the step that makes a folder link.
- **App ID**: `com.claimpath.guide` can't change once the app is in a store.
- **Signing keys**: never commit them. This repository is public.
- **Phone-only code**: use `isPhoneApp` from `src/utils/platform.ts`.
- **Saving a PDF on Android** uses our own small plugin, `SavePdfPlugin.java`, because Android's share menu often can't save a file. The iPhone's can.

## Adding Another State (Multi-State Expansion)
1. Duplicate `src/rules/states/PA.ts`, `PA.sources.ts` and `PA.troubles.ts` (for example, as `NJ.ts`, `NJ.sources.ts` and `NJ.troubles.ts`).
2. Update the state agency metadata, official `.gov` portal URLs, helpline hours, waiting week, certification cadence, appeal deadlines, and state-specific rules/forms. Leave out optional fields you can't confirm from an official source (`appealDays`, `waitingWeek`, `certificationWindow`, `workSearchStartWeek`): the app then points people to their official notice instead of showing a guessed date, and doesn't set reminders for it.
3. Register the new rulepack inside `src/rules/states/registry.ts` (replacing its `makeRoutingOnlyPack(...)` stub).
4. The intake wizard, interstate router, timeline builder, checklist, phone kit, and State Rules page all update automatically.

## Help When Something Goes Wrong
Every step needs a `troubles` list (`src/rules/schema.ts`), or the code won't compile. Pennsylvania's is in `src/rules/states/PA.troubles.ts`. The other states share a general one in `registry.ts`, because we haven't checked their rules.

- Write the problem the way the person would say it, and start the fix with the first thing to do.
- Check phone numbers, deadlines, and button names against an official page, and cite it. Pennsylvania's sources and phone numbers are in `PA.sources.ts`.
- `src/rules/troubles.test.ts` keeps entries short, stops phone numbers nobody has checked, and keeps Pennsylvania's rules out of other states.

## Needs Expert Review
The PA rules were drafted from official PA L&I guidelines and still need a review by someone who knows PA unemployment. Useful additions would be county-specific CareerLink tips and local phone queue advice.

Every fact was checked against official pages on December 30, 2026. Ask the reviewer about these, because the official pages disagree or leave them open:
- **First weekly certification in PA**: the handbook says the first Sunday after applying, but the weekly certification page says "typically the second Sunday." The app goes by the first and says so.
- **When to apply in PA**: PA denies a first week that was mostly worked, and says 80% of normal hours usually counts as a full week. The app tells people to wait for Sunday if their last day is Thursday or later (`src/rules/filingDay.ts`).
- **Appeals in Delaware**: the law says 15 days, but one state FAQ page still says 10.

## Skipped Questions and Dates
- Questions people can skip start blank. The rules treat a blank as "not sure" (`SKIPPED_ANSWERS` in `src/types/claim.ts`), and the plan says how many were skipped. Don't pre-fill them.
- Dates that can't be right, such as a decision notice dated in the future, are caught in `src/rules/dateChecks.ts` and are never used to count a deadline.

## Official Words
Plain-language meanings for words such as "base year" live in `src/rules/glossary.ts`, and words specific to one state go in that state's `terms`. The plan explains a word wherever it comes up in a step or heads-up, and the State Rules page lists them all.

## Outages and Other Service Alerts
If a state agency has an outage, add a `serviceAlert` to that state in `registry.ts`. It shows on the plan, the State Rules page and the PDF. Put the date you checked in the text, and set `newClaimsPaused` if people can't apply. **Take it out as soon as it's over.** Maryland has one now, because its system went offline in December 2026.

## Yearly Upkeep
Pennsylvania resets its severance threshold every January. Add the new row to `SEVERANCE_THRESHOLDS` in `src/rules/states/PA.ts`. Until then, the app tells users its figure is from a different year.

When you've checked a state's rules, update its `lastVerifiedDate`. More than a year after that date, or once a new year's figure is missing, the plan and the State Rules page say the rules may be out of date (`src/rules/freshness.ts`). This matters most in the phone apps, because people can keep an old copy for years.

Also check that a credit week is still $116 (`terms` in the same file), and that the phone numbers and advice in `PA.troubles.ts` still match their sources. `src/rules/facts.test.ts` lists facts that were wrong once, so change those only after reading the official page again.

## Disclaimer
ClaimPath is an independent informational tool and is **not** affiliated with the Pennsylvania Department of Labor & Industry or any government agency. Final eligibility decisions and deadlines are determined solely by official state agencies.
