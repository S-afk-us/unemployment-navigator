import { describe, expect, it } from 'vitest'
import { STATE_REGISTRY } from '../rules/states/registry'
import { splitPhoneNumbers } from './phone'

const numbersIn = (text: string) =>
  splitPhoneNumbers(text).flatMap((part) => (part.tel ? [part.tel] : []))

describe('phone numbers', () => {
  it('are split out of the words around them, with nothing lost', () => {
    const text = 'Call 1-888-313-7284 or 717-555-0100 (24/7).'
    expect(splitPhoneNumbers(text)).toEqual([
      { text: 'Call ' },
      { text: '1-888-313-7284', tel: '+18883137284' },
      { text: ' or ' },
      { text: '717-555-0100', tel: '+17175550100' },
      { text: ' (24/7).' },
    ])
  })

  it.each(['', 'Check official state portal', 'SF-8 / SF-50 / DD-214', '2026-12-29', 'UC-44F'])(
    'leaves other text alone: %s',
    (text) => {
      expect(numbersIn(text)).toEqual([])
      expect(splitPhoneNumbers(text).map((part) => part.text).join('')).toBe(text)
    },
  )

  it('leaves out fax numbers, but not a phone number after one', () => {
    expect(numbersIn('You can fax 855-728-2329.')).toEqual([])
    expect(numbersIn('Fax it to 855-728-2329, or call 1-888-313-7284.')).toEqual(['+18883137284'])
  })

  it.each(Object.values(STATE_REGISTRY))('can all be called in $name', (pack) => {
    const listed = [
      pack.helplinePhone,
      pack.automatedPhone,
      pack.virtualAssistantPhone,
      pack.spanishCertificationPhone,
      ...pack.actionRules.map((rule) => rule.phoneInfo?.number),
    ].filter((number) => number !== undefined)
    for (const number of listed) expect(numbersIn(number), number).toHaveLength(1)
  })

  it('are found in Pennsylvania, so the check above has something to check', () => {
    expect(numbersIn(STATE_REGISTRY.PA.helplinePhone ?? '')).toHaveLength(1)
  })
})
