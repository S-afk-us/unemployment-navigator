import type { BaseYearInfo } from './schema'

export function parseLocalDate(isoDate: string): Date | null {
  if (!isoDate) return null
  const parts = isoDate.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  // Date inputs emit half-typed years such as 0002-12-01 while the user is still typing.
  if (parts[0] < 1900) return null
  return new Date(parts[0], parts[1] - 1, parts[2])
}

/** The format date inputs use, such as 2026-12-01. */
export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  result.setDate(result.getDate() + days)
  return result
}

export function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatCompactDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function getNextSunday(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = d.getDay()
  const delta = day === 0 ? 7 : 7 - day
  d.setDate(d.getDate() + delta)
  return d
}

/** The Sunday that starts the Sunday-Saturday claim week containing `date`. */
export function getClaimWeekStart(date: Date): Date {
  return addDays(date, -date.getDay())
}

export function adjustForWeekend(date: Date): { date: Date; adjusted: boolean } {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = d.getDay()
  if (day === 6) {
    d.setDate(d.getDate() + 2)
    return { date: d, adjusted: true }
  }
  if (day === 0) {
    d.setDate(d.getDate() + 1)
    return { date: d, adjusted: true }
  }
  return { date: d, adjusted: false }
}

export function daysBetween(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime()
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime()
  return Math.round((b - a) / (1000 * 60 * 60 * 24))
}

/** "1 day" or "5 days". */
export function countDays(days: number): string {
  return days === 1 ? '1 day' : `${days} days`
}

function quarterInfo(year: number, q: number): { label: string; start: string; end: string } {
  const ranges: Record<number, { start: string; end: string }> = {
    1: { start: `Jan 1, ${year}`, end: `Mar 31, ${year}` },
    2: { start: `Apr 1, ${year}`, end: `Jun 30, ${year}` },
    3: { start: `Jul 1, ${year}`, end: `Sep 30, ${year}` },
    4: { start: `Oct 1, ${year}`, end: `Dec 31, ${year}` },
  }
  return { label: `Q${q} ${year}`, ...ranges[q] }
}

function shiftQuarter(year: number, q: number, delta: number): { year: number; q: number } {
  const absolute = year * 4 + (q - 1) + delta
  const newYear = Math.floor(absolute / 4)
  const newQ = (absolute % 4) + 1
  return { year: newYear, q: newQ }
}

/**
 * Standard US / PA Base Year:
 * First 4 of the last 5 completed calendar quarters before the claim takes effect.
 *
 * A claim takes effect on the Sunday of the week it is filed, so a claim filed on
 * Thursday Jan 1 belongs to the week (and quarter) that began on Sunday Dec 27.
 */
export function computeStandardBaseYear(dateFiled: Date): BaseYearInfo {
  const filingDate = getClaimWeekStart(dateFiled)
  const filingYear = filingDate.getFullYear()
  const filingQ = Math.floor(filingDate.getMonth() / 3) + 1

  const excluded = shiftQuarter(filingYear, filingQ, -1)
  const endQ = shiftQuarter(filingYear, filingQ, -2)
  const startQ = shiftQuarter(filingYear, filingQ, -5)

  const excludedInfo = quarterInfo(excluded.year, excluded.q)
  const endInfo = quarterInfo(endQ.year, endQ.q)
  const startInfo = quarterInfo(startQ.year, startQ.q)
  const currentInfo = quarterInfo(filingYear, filingQ)

  return {
    quarterLabel: `${startInfo.label} – ${endInfo.label}`,
    startDateLabel: startInfo.start,
    endDateLabel: endInfo.end,
    excludedQuarterLabel: `${excludedInfo.label} (${excludedInfo.start} – ${excludedInfo.end})`,
    filingQuarterLabel: `${currentInfo.label} (${currentInfo.start} – ${currentInfo.end})`,
    explanation: `If you file during ${currentInfo.label}, your base year uses the first 4 of the last 5 completed quarters: ${startInfo.start} through ${endInfo.end}. Your most recent completed quarter (${excludedInfo.label}) is skipped.`,
  }
}
