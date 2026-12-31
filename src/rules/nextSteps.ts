import { countDays } from './dateUtils'
import type { ResolvedAction } from './schema'

/**
 * Critical steps with a date attached, soonest first. A certification stays on the list after
 * it's checked off, because another one always follows.
 */
export function getUpcomingSteps(
  actions: ResolvedAction[],
  completedIds: readonly string[],
): ResolvedAction[] {
  return actions.filter(
    (action) =>
      action.priority === 'critical' &&
      (action.dueInDays !== null || action.deadlineOnNotice) &&
      (action.recurs || !completedIds.includes(action.id)),
  )
}

function inDays(days: number): string {
  if (days === 0) return 'today'
  return days === 1 ? 'tomorrow' : `in ${days} days`
}

/** Says when a step is due, in a few words that include the date. */
export function describeDue(action: ResolvedAction): string {
  const { dueInDays, computedDueDate } = action
  if (action.deadlineOnNotice) return 'Check your notice for the deadline today'
  if (dueInDays === null) return action.timingLabel
  if (action.mustWait) return `Wait until ${computedDueDate}`
  if (action.isOpenNow) return `Open now. File it by Saturday (${computedDueDate})`
  if (dueInDays < 0) {
    // A date we only expect something by, such as a letter, isn't a deadline anyone can miss.
    if (!action.isDeadline) return `${action.dueName} ${computedDueDate}`
    return `Deadline passed ${countDays(-dueInDays)} ago (${computedDueDate})`
  }
  if (action.isDeadline) return `Due ${inDays(dueInDays)} (${computedDueDate})`
  if (action.recurs) return `Opens ${inDays(dueInDays)} (${computedDueDate})`
  return dueInDays === 0 ? 'Do this today' : `Do this by ${computedDueDate}`
}

/** True when a deadline has passed, is a week away or less, or still has to be looked up. */
export function isPressing(action: ResolvedAction): boolean {
  return (
    action.deadlineOnNotice ||
    (action.isDeadline && action.dueInDays !== null && action.dueInDays <= 7)
  )
}
