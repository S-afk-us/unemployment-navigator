import { areRulesOutOfDate, formatMonth } from '../rules/freshness'
import type { StateRulePack } from '../rules/schema'
import { isPhoneApp } from '../utils/platform'

/** Says so when a state's rules are too old to trust. Otherwise it shows nothing. */
export function OutOfDateNotice({ statePack, today }: { statePack: StateRulePack; today: Date }) {
  if (!areRulesOutOfDate(statePack, today)) return null
  return (
    <div className="print-break-avoid mt-6 max-w-[65ch] rounded-2xl border border-amber-300 bg-amber-50 p-5 text-base leading-relaxed text-amber-950">
      <h2 className="font-bold">These rules may be out of date</h2>
      <p className="mt-1">
        We last checked them in {formatMonth(statePack.lastVerifiedDate)}, and states change their
        amounts and deadlines.{' '}
        {isPhoneApp && 'Update ClaimPath from your phone’s app store to get the newest rules. '}
        Check anything important on the{' '}
        <a
          href={statePack.officialPortalUrl}
          target="_blank"
          rel="noreferrer"
          className="font-semibold underline underline-offset-4"
        >
          official site
        </a>
        .
      </p>
    </div>
  )
}
