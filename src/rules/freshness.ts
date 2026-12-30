import { getClaimWeekStart } from './dateUtils'
import type { StateRulePack } from './schema'

/** States set new figures every year, so rules checked longer ago than this can't be relied on. */
const MAX_AGE_MONTHS = 12

/** Turns "2026-12" into "December 2026". */
export function formatMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })
}

/**
 * True once a state's amounts or deadlines may have changed since we checked them. The website
 * updates for everyone at once, but people can keep an old copy of a phone app for years.
 */
export function areRulesOutOfDate(pack: StateRulePack, today: Date): boolean {
  const [year, month] = pack.lastVerifiedDate.split('-').map(Number)
  const monthsOld = (today.getFullYear() - year) * 12 + (today.getMonth() + 1 - month)
  const yearlyFigure = pack.getSeveranceThreshold?.(getClaimWeekStart(today))
  return monthsOld > MAX_AGE_MONTHS || Boolean(yearlyFigure?.isOutdated)
}
