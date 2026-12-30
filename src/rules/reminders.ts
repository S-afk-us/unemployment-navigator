import { addDays } from './dateUtils'
import type { ActionPlan } from './schema'

export interface Reminder {
  at: Date
  /** Shown on the lock screen, where anyone can read it, so it never says what the plan is for. */
  title: string
  /** What it's really about. Only shown inside the app. */
  about: string
}

const REMINDER_HOUR = 10
const DAYS_BEFORE_DEADLINE = [7, 2, 0]
/** How far ahead we set weekly reminders. Opening the app sets them again from that day. */
const CERTIFICATION_WEEKS = 26

/** Says how close a deadline is without saying which one. */
function deadlineTitle(daysAway: number): string {
  return daysAway === 0
    ? 'A deadline in your plan is today'
    : `A deadline in your plan is ${daysAway} days away`
}

/**
 * When to remind someone about their plan, soonest first. Some of these can already have passed.
 * Only dates the plan is sure about count: a state whose certification days we haven't verified
 * gets no certification reminders, because a guess could cost someone a week of benefits.
 */
export function getReminders(plan: ActionPlan, completedIds: readonly string[]): Reminder[] {
  const planDate = new Date(plan.generatedAt)
  const on = (daysFromPlan: number): Date => {
    const date = addDays(planDate, daysFromPlan)
    date.setHours(REMINDER_HOUR)
    return date
  }
  // Until the claim is filed, these dates are only examples, counted from today.
  const hasFiled = plan.filing.status !== 'not_filed'

  return plan.actions
    .flatMap((action): Reminder[] => {
      const { dueInDays: due, dueName } = action
      if (due === null || !dueName) return []

      if (action.recurs) {
        if (!hasFiled) return []
        // Once it's open, the date is the Saturday it closes. We remind people the Sunday it opens.
        const sunday = action.isOpenNow ? due - 6 : due
        return Array.from({ length: CERTIFICATION_WEEKS }, (_, week) => ({
          at: on(sunday + week * 7),
          title: 'Your weekly step is ready',
          about: 'Your weekly certification',
        }))
      }

      if (completedIds.includes(action.id)) return []
      if (action.isDeadline) {
        if (!hasFiled) return []
        return DAYS_BEFORE_DEADLINE.map((days) => ({
          at: on(due - days),
          title: deadlineTitle(days),
          about: `Your ${dueName}`,
        }))
      }
      if (action.priority !== 'critical') return []
      return [{ at: on(due), title: 'Time for the next step in your plan', about: action.title }]
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime())
}
