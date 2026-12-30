import { describe, expect, it } from 'vitest'
import { areRulesOutOfDate, formatMonth } from './freshness'
import { getStatePack } from './states/registry'

const at = (iso: string) => new Date(`${iso}T12:00:00`)
const checkedIn = (code: 'PA' | 'NJ', lastVerifiedDate: string) => ({
  ...getStatePack(code),
  lastVerifiedDate,
})

describe('the out-of-date warning', () => {
  it.each(['PA', 'NJ'] as const)('starts once the %s rules are more than a year old', (code) => {
    const pack = checkedIn(code, '2026-12')
    expect(areRulesOutOfDate(pack, at('2026-12-30'))).toBe(false)
    expect(areRulesOutOfDate(pack, at('2027-12-31'))).toBe(false)
    expect(areRulesOutOfDate(pack, at('2028-01-01'))).toBe(true)
    expect(areRulesOutOfDate(pack, at('2031-06-01'))).toBe(true)
  })

  it('starts when a new year’s figure is missing, however recently the rules were checked', () => {
    const pack = checkedIn('PA', '2027-11')
    expect(areRulesOutOfDate(pack, at('2027-12-31'))).toBe(false)
    expect(areRulesOutOfDate(pack, at('2028-01-02'))).toBe(true)
  })

  it('names the month they were checked', () => {
    expect(formatMonth('2026-12')).toBe('December 2026')
  })
})
