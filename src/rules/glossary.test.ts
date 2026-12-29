import { describe, expect, it } from 'vitest'
import { DEFAULT_INTAKE, type AnsweredIntake } from '../types/claim'
import { evaluateClaimPlan } from './engine'
import { findTerms, getGlossary } from './glossary'
import { getStatePack, STATE_REGISTRY } from './states/registry'

const PA = getGlossary(getStatePack('PA'))
const namesIn = (...texts: string[]) => findTerms(texts, PA).map((t) => t.term)

describe('explaining official words', () => {
  it.each([
    ['Verify your base-year wages', 'Base year'],
    ['Outside your Base Year', 'Base year'],
    ['inside your current benefit year', 'Benefit year'],
    ['18+ credit weeks', 'Credit week'],
    ['before the Referee hearing', 'Referee'],
    ['Request backdating', 'Backdating'],
    ['Form UC-44F (Financial Determination)', 'Determination'],
    ['generally NOT willful misconduct', 'Willful misconduct'],
  ])('finds the word in "%s"', (text, term) => {
    expect(namesIn(text)).toEqual([term])
  })

  it('finds nothing in plain text, and copes with missing text', () => {
    expect(namesIn('File your claim this week')).toEqual([])
    expect(findTerms([undefined, ''], PA)).toEqual([])
  })

  it('gives the same answer every time', () => {
    expect(namesIn('your base year')).toEqual(namesIn('your base year'))
  })

  it('explains every Pennsylvania word somewhere in the Pennsylvania guide', () => {
    const { actionRules, eligibilityFlags } = getStatePack('PA')
    const guide = JSON.stringify([actionRules, eligibilityFlags])
    expect(namesIn(guide)).toEqual(PA.map((t) => t.term))
  })

  it('never shows another state Pennsylvania’s $116 credit week', () => {
    for (const pack of Object.values(STATE_REGISTRY).filter((p) => p.code !== 'PA')) {
      expect(JSON.stringify(getGlossary(pack))).not.toContain('$116')
    }
  })

  it('explains each word only once per state', () => {
    for (const pack of Object.values(STATE_REGISTRY)) {
      const terms = getGlossary(pack).map((t) => t.term)
      expect(new Set(terms).size).toBe(terms.length)
    }
  })
})

describe('plain words in the plan', () => {
  const answers: AnsweredIntake = {
    ...DEFAULT_INTAKE,
    separationReason: 'layoff',
    claimStage: 'not_yet',
  }

  it.each([
    ['PA', 'NJ', 'New Jersey is likely the state that pays your claim'],
    ['NJ', 'PA', 'Pennsylvania pays your claim'],
    ['NJ', 'NY', 'New York pays your claim'],
  ] as const)('says who pays when someone lives in %s and worked in %s', (home, work, text) => {
    const { routing } = evaluateClaimPlan(
      { ...answers, residenceState: home, primaryWorkState: work },
      null,
      new Date(2026, 11, 29),
    )
    expect(routing.liableVsAgentNote).toContain(text)
  })
})
