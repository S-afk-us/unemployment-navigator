import type { ServiceAlert } from '../rules/schema'
import { PhoneText } from './PhoneText'

/** Tells people about something out of the ordinary at a state agency, such as an outage. */
export function ServiceAlertNotice({ alert }: { alert: ServiceAlert | undefined }) {
  if (!alert) return null
  return (
    <div className="print-break-avoid mt-6 max-w-[65ch] rounded-2xl border border-amber-300 bg-amber-50 p-5 text-base leading-relaxed text-amber-950">
      <h2 className="font-bold">{alert.title}</h2>
      <p className="mt-1">
        <PhoneText>{alert.detail}</PhoneText>
      </p>
      <a
        href={alert.source.url}
        target="_blank"
        rel="noreferrer"
        className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
      >
        See the latest update
      </a>
    </div>
  )
}
