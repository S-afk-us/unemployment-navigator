import { describe, expect, it } from 'vitest'
import { splitPhoneNumbers } from '../utils/phone'
import {
  DEBIT_CARD_LINE,
  FRAUD_LINE,
  HELPLINE,
  PAT_LINE,
  TREASURY_LINE,
  VISIT_LINE,
} from './states/PA.sources'
import { PA_TROUBLES } from './states/PA.troubles'
import { STATE_REGISTRY } from './states/registry'

const PACKS = Object.values(STATE_REGISTRY)
const PA = STATE_REGISTRY.PA
const STEPS = PACKS.flatMap((pack) => pack.actionRules.map((rule) => ({ pack, rule, id: rule.id })))

describe('help for when something goes wrong', () => {
  it.each(STEPS)('is on $id, and is quick to read', ({ rule }) => {
    expect(rule.troubles.length).toBeGreaterThanOrEqual(2)
    expect(new Set(rule.troubles.map((t) => t.problem)).size).toBe(rule.troubles.length)
    for (const { problem, fix } of rule.troubles) {
      expect(problem.length, problem).toBeLessThanOrEqual(60)
      expect(problem, 'reads as a label').not.toMatch(/[.!?]$/)
      expect(fix.length, fix).toBeLessThanOrEqual(340)
      expect(fix).toMatch(/[.”]$/)
      expect(fix).not.toMatch(/undefined|\$\{|\s{2}/)
    }
  })

  it('only cites sources that are on the State Rules page', () => {
    for (const { pack, rule } of STEPS) {
      for (const { problem, source } of rule.troubles) {
        if (source) expect(pack.sources, `${rule.id}: ${problem}`).toContainEqual(source)
      }
    }
  })

  it('uses everything written for Pennsylvania', () => {
    const shown = PA.actionRules.map((rule) => rule.troubles)
    for (const [name, troubles] of Object.entries(PA_TROUBLES)) {
      expect(shown.filter((t) => t === troubles), name).toHaveLength(1)
    }
  })

  it('only gives out phone numbers we have checked', () => {
    const checked = [
      HELPLINE,
      PAT_LINE,
      VISIT_LINE,
      TREASURY_LINE,
      DEBIT_CARD_LINE,
      FRAUD_LINE,
      // National Personnel Records Center:
      // https://www.archives.gov/veterans/military-service-records
      '1-314-801-0800',
    ]
    const given = STEPS.flatMap(({ rule }) => rule.troubles)
      .flatMap(({ fix }) => splitPhoneNumbers(fix))
      .flatMap((part) => (part.tel ? [part.text] : []))
    expect([...new Set(given)].sort()).toEqual([...checked].sort())
  })

  it('never gives Pennsylvania’s rules to other states', () => {
    const others = PACKS.filter((pack) => pack.code !== 'PA').flatMap((pack) => pack.actionRules)
    expect(JSON.stringify(others.map((rule) => rule.troubles))).not.toMatch(
      /pennsylvania|careerlink|referee|pa\.gov|\b\d+ days\b/i,
    )
  })
})

describe('advice that used to be wrong', () => {
  const guide = [
    ...PA.actionRules.flatMap((r) => [
      r.summary,
      r.whyItMatters,
      ...(r.substeps ?? []),
      ...(r.phoneScript ?? []),
      ...r.troubles.map((t) => t.fix),
    ]),
    ...PA.eligibilityFlags.flatMap((f) => [f.detail, f.tip]),
    ...PA.documentRules.flatMap((d) => [d.whyNeeded, d.whereToFind]),
  ]

  it('only connects a Keystone ID with PA CareerLink®', () => {
    const mentions = guide.filter((text) => text.includes('Keystone'))
    expect(mentions.length).toBeGreaterThan(0)
    for (const text of mentions) expect(text).toContain('Keystone ID you’ll use for PA CareerLink®')
  })

  it('doesn’t offer payment plans or waivers that regular PA benefits don’t have', () => {
    const plans = guide.filter((text) => /payment plan/i.test(text) && !text.includes('IRS'))
    expect(plans.length).toBeGreaterThan(0)
    for (const text of plans) expect(text).toMatch(/no formal payment plans/)

    const overpayment = PA.actionRules.find((r) => r.id === 'pa-check-overpayment')!
    expect(`${overpayment.title} ${overpayment.summary}`).not.toMatch(/waiver|payment plan/i)
  })
})
