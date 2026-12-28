# ClaimPath — Unemployment Filing Action Guide (PA + Multi-State)

ClaimPath helps people navigate unemployment filing step by step. Users enter non-sensitive details about their location, work history across states, employer, and reason for separation, and ClaimPath builds a personalized action plan: where to file, forms to expect, phone numbers & scripts, deadlines, documents to gather, and eligibility heads-up notes.

## Key Features
- **Privacy-first local-only MVP**: Everything stays in the browser's `localStorage`. No backend, no accounts, and explicit reminders never to enter SSNs, bank numbers, or passwords.
- **Pluggable Multi-State Rules Engine**: Pennsylvania (`PA`) ships with a full, inspectable rulepack (`src/rules/states/PA.ts`), while neighboring states (`NJ`, `NY`, `OH`, `DE`, `MD`, `WV`, `VA`) are wired for interstate routing and Combined Wage Claim (CWC) detection.
- **Dynamic Base-Year & Deadline Calculator**: Computes the standard base-year quarter window (first 4 of the last 5 completed quarters), PA CareerLink® 30-day registration deadline, waiting week, weekly certifications, and weekend-adjusted PA 21-day appeal deadlines.
- **Printable Action Packet & Phone Prep Kit**: Print or save a clean PDF including the checklist, document list, tailored phone call script, questions to ask, and a writable call log table.
- **Built-in State Rules Explorer**: Inspect every PA rule, portal link, phone number, and expansion blueprint — ideal for reviewing with a PA UC subject-matter expert.

## Running Locally
```powershell
npm install
npm run dev
```

To build for production:
```powershell
npm run build
npm run preview
```

## Adding Another State (Multi-State Expansion)
1. Duplicate `src/rules/states/PA.ts` (for example, `src/rules/states/NJ.ts`).
2. Update the state agency metadata, official `.gov` portal URLs, helpline hours, waiting week, certification cadence, appeal deadlines, and state-specific rules/forms.
3. Register the new rulepack inside `src/rules/states/registry.ts` (replacing its `makeRoutingOnlyPack(...)` stub).
4. The intake wizard, interstate router, timeline builder, checklist, phone kit, and State Rules Explorer all update automatically.

## Disclaimer
ClaimPath is an independent informational tool and is **not** affiliated with the Pennsylvania Department of Labor & Industry or any government agency. Final eligibility decisions and deadlines are determined solely by official state agencies.
