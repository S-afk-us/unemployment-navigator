import { hasDecision, type ClaimIntake } from '../types/claim'
import { daysBetween, formatCompactDate, parseLocalDate } from './dateUtils'

export type DateField =
  | 'startDate'
  | 'lastDayWorked'
  | 'claimFiledDate'
  | 'determinationDate'
  | 'backdateTargetDate'

const CHECK_YEAR = 'Check the year on this date.'

/** Dates that can't be right, with what to tell the person. Unused and blank dates are fine. */
export function findDateProblems(
  intake: ClaimIntake,
  today: Date,
): Partial<Record<DateField, string>> {
  const problems: Partial<Record<DateField, string>> = {}

  /** Returns the date if it's usable, and records why if it isn't. */
  const check = (field: DateField, futureMessage: string, maxDaysAhead = 0): Date | null => {
    if (!intake[field]) return null
    const date = parseLocalDate(intake[field])
    if (!date || Number.isNaN(date.getTime())) {
      problems[field] = CHECK_YEAR
      return null
    }
    if (daysBetween(today, date) > maxDaysAhead) {
      problems[field] = futureMessage
      return null
    }
    return date
  }

  const start = check('startDate', 'This date is in the future. Enter the day you started this job.')
  // A layoff can be announced ahead of time, so a last day in the coming year is fine.
  const lastDay = check('lastDayWorked', CHECK_YEAR, 366)
  if (start && lastDay && lastDay < start) {
    problems.lastDayWorked = `This is before your start date (${formatCompactDate(start)}). Check both dates.`
  }

  const { claimStage } = intake
  if (claimStage !== '' && claimStage !== 'not_yet') {
    const filed = check(
      'claimFiledDate',
      'This date is in the future. Enter the day you filed your claim.',
    )
    if (hasDecision(claimStage)) {
      const decided = check(
        'determinationDate',
        'This date is in the future. Enter the date printed on your notice, not the appeal deadline.',
      )
      if (filed && decided && decided < filed) {
        problems.determinationDate = `This is before the day you filed (${formatCompactDate(filed)}). Check both dates.`
      }
    }
  }

  if (intake.needsBackdate === 'yes') {
    check('backdateTargetDate', 'This date is in the future. Enter the earlier date you need.')
  }
  return problems
}

/** Blanks out dates that can't be right, so no deadline is ever counted from one. */
export function dropBadDates<T extends ClaimIntake>(intake: T, today: Date): T {
  const cleaned = { ...intake }
  for (const field of Object.keys(findDateProblems(intake, today))) {
    Object.assign(cleaned, { [field]: '' })
  }
  return cleaned
}
