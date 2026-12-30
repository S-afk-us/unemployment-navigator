import { Bell, BellRing } from 'lucide-react'
import type { Reminder } from '../rules/reminders'
import type { ActionPlan } from '../rules/schema'
import type { ReminderProblem } from '../utils/reminders'

const PROBLEM_TEXT: Record<NonNullable<ReminderProblem>, string> = {
  blocked: 'To get them, allow notifications for ClaimPath in your phone’s settings.',
  failed: 'Your phone couldn’t update your reminders. Turn them off and on again.',
}

function formatReminderTime(date: Date): string {
  return date.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** Turns phone alerts for the plan's dates on and off. Only the apps show this. */
export function RemindersPanel({
  plan,
  reminders,
  isOn,
  problem,
  onTurnOn,
  onTurnOff,
}: {
  plan: ActionPlan
  reminders: Reminder[]
  isOn: boolean
  problem: ReminderProblem
  onTurnOn: () => void
  onTurnOff: () => void
}) {
  const now = new Date()
  const next = reminders.find(({ at }) => at > now)
  if (!isOn && !next) return null

  const { statePack, filing } = plan
  const isWorking = isOn && problem !== 'blocked'
  const Icon = isWorking ? BellRing : Bell
  const missing = !statePack.certificationWindow
    ? `We don’t know ${statePack.code === 'OTHER' ? 'your state' : statePack.name}’s certification days, so set your own reminder for those.`
    : filing.status === 'not_filed'
      ? 'Once you’ve filed, add the date to your answers. Then we can remind you to certify each week.'
      : null

  return (
    <section
      aria-labelledby="reminders-title"
      className="no-print mt-4 flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5"
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-navy-600" aria-hidden="true" />
      <div className="min-w-0 max-w-[60ch] text-base leading-relaxed text-slate-700">
        {/* Read aloud when it changes, so turning reminders on or off gets an answer. */}
        <div aria-live="polite" className="space-y-2">
          <h2 id="reminders-title" className="font-semibold leading-snug text-navy-900">
            {problem === 'blocked'
              ? 'Your phone is blocking reminders'
              : isOn
                ? 'Reminders are on'
                : 'Get reminders on this phone'}
          </h2>
          {problem && <p className="font-semibold text-rose-700">{PROBLEM_TEXT[problem]}</p>}
          {!isWorking && !problem && (
            <p>
              We’ll alert you around 10 AM when a date in your plan is close. The alerts don’t
              mention unemployment.
            </p>
          )}
          {isWorking &&
            (next ? (
              <p>
                Next one:{' '}
                <strong className="font-semibold tabular-nums text-navy-900">
                  {formatReminderTime(next.at)}
                </strong>
                <span className="block">{next.about}</span>
              </p>
            ) : (
              <p>Nothing in your plan needs one right now.</p>
            ))}
          {missing && <p>{missing}</p>}
          {isWorking && (
            <p>Alerts can be late or missed, so keep checking your plan and your letters too.</p>
          )}
        </div>
        <button
          type="button"
          onClick={isOn ? onTurnOff : onTurnOn}
          className="mt-3 min-h-11 rounded-xl border border-navy-300 px-4 py-2 font-semibold text-navy-800 transition hover:bg-navy-50"
        >
          {isOn ? 'Turn off reminders' : problem ? 'Try again' : 'Turn on reminders'}
        </button>
      </div>
    </section>
  )
}
