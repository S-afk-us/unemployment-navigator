import { describe, expect, it } from 'vitest'
import type { StateCode } from '../types/claim'
import { STATE_REGISTRY } from './states/registry'

/**
 * Public, authoritative domains allowed for citations.
 * Any `.gov` domain is allowed, plus official state/federal `.org` portals.
 */
const ALLOWED_NON_GOV_HOSTS = new Set([
  'workforcewv.org',
  'www.workforcewv.org',
  'careeronestop.org',
  'www.careeronestop.org',
])

function isAuthoritativeUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'https:') return false
    const host = parsed.hostname.toLowerCase()
    return host.endsWith('.gov') || ALLOWED_NON_GOV_HOSTS.has(host)
  } catch {
    return false
  }
}

const VERIFIED_DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

describe('authoritative source policy', () => {
  it.each(Object.keys(STATE_REGISTRY) as StateCode[])(
    'requires valid authoritative sources for %s',
    (code) => {
      const pack = STATE_REGISTRY[code]

      // Every state portal URL must be HTTPS on an authoritative domain
      expect(isAuthoritativeUrl(pack.officialPortalUrl), pack.officialPortalUrl).toBe(true)

      // Every state pack must list at least one official source
      expect(pack.sources.length).toBeGreaterThan(0)
      for (const src of pack.sources) {
        expect(src.label.trim().length).toBeGreaterThan(0)
        expect(isAuthoritativeUrl(src.url), `${code}: ${src.url}`).toBe(true)
        expect(src.verifiedDate, `${code}: ${src.label}`).toMatch(VERIFIED_DATE_PATTERN)
      }

      // Any state that publishes an appeal window must cite an official appeal source
      if (pack.appealDays !== undefined) {
        expect(
          pack.sources.some((src) => /appeal/i.test(src.topic ?? '')),
          `${code} specifies appealDays (${pack.appealDays}) without a dedicated appeal source`,
        ).toBe(true)
      }

      // Every inline citation on actions and heads-up flags must be authoritative & dated
      for (const rule of pack.actionRules) {
        if (rule.source) {
          expect(isAuthoritativeUrl(rule.source.url), `${code}/${rule.id}`).toBe(true)
          expect(rule.source.verifiedDate, `${code}/${rule.id}`).toMatch(VERIFIED_DATE_PATTERN)
        }
        for (const { problem, source } of rule.troubles) {
          if (!source) continue
          expect(isAuthoritativeUrl(source.url), `${code}/${rule.id}: ${problem}`).toBe(true)
          expect(source.verifiedDate, `${code}/${rule.id}: ${problem}`).toMatch(VERIFIED_DATE_PATTERN)
        }
      }
      for (const flag of pack.eligibilityFlags) {
        if (flag.source) {
          expect(isAuthoritativeUrl(flag.source.url), `${code}/${flag.id}`).toBe(true)
          expect(flag.source.verifiedDate, `${code}/${flag.id}`).toMatch(VERIFIED_DATE_PATTERN)
        }
      }
    },
  )
})
