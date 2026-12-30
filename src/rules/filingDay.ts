import type { ClaimIntake } from '../types/claim'
import { getNextSunday, parseLocalDate } from './dateUtils'
import type { StateRulePack } from './schema'

const THURSDAY = 4

/**
 * The first day someone should apply for benefits, or reopen their claim. It's today, unless their
 * last day of work is so late in a week that the state would treat it as a full week of work.
 * Pennsylvania denies the first week of a claim that's opened too early, and says 80% of someone's
 * usual hours is usually a full week, so we assume that for a last day from Thursday on.
 */
export function getFirstFilingDay(
  intake: Pick<
    ClaimIntake,
    'lastDayWorked' | 'claimStage' | 'separationReason' | 'currentlyWorkingPartTime'
  >,
  statePack: Pick<StateRulePack, 'waitAfterFullWeek'>,
  today: Date,
): Date {
  const lastDay = parseLocalDate(intake.lastDayWorked)
  const isStillWorking =
    intake.separationReason === 'reduced_hours' || intake.currentlyWorkingPartTime
  if (!statePack.waitAfterFullWeek || !lastDay || isStillWorking) return today

  const firstDay = lastDay.getDay() >= THURSDAY ? getNextSunday(lastDay) : lastDay
  return firstDay > today ? firstDay : today
}
