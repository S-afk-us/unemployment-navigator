import type { GlossaryTerm, StateRulePack } from './schema'

/** Official words that mean the same thing in every state. State packs add their own. */
const COMMON_TERMS: GlossaryTerm[] = [
  {
    term: 'Base year',
    pattern: /base[- ]year/i,
    meaning:
      'The 12 months of past pay the state looks at to decide if you qualify and how much you get.',
  },
  {
    term: 'Benefit year',
    pattern: /benefit year/i,
    meaning: 'The 52 weeks your claim lasts, starting the week you apply.',
  },
  {
    term: 'Additional claim',
    pattern: /additional claim/i,
    meaning: 'Adds a new job loss to a claim you opened in the last 12 months.',
  },
  {
    term: 'Determination',
    pattern: /\bdeterminations?\b/i,
    meaning: 'The agency’s written decision about your claim.',
  },
  {
    term: 'Adjudication',
    pattern: /\badjudicat/i,
    meaning: 'The agency’s review of the facts before it decides if you qualify.',
  },
  {
    term: 'Backdating',
    pattern: /\bbackdat/i,
    meaning: 'Asking for your claim to start earlier than the week you applied.',
  },
  {
    term: 'Non-fault overpayment',
    pattern: /non-fault/i,
    meaning: 'You were paid too much, but it wasn’t your fault.',
  },
]

/** Every official word we explain for a state. */
export function getGlossary(pack: StateRulePack): GlossaryTerm[] {
  return [...COMMON_TERMS, ...(pack.terms ?? [])]
}

/** The official words that come up in some text, in glossary order. */
export function findTerms(texts: Array<string | undefined>, glossary: GlossaryTerm[]): GlossaryTerm[] {
  return glossary.filter(({ pattern }) => texts.some((text) => text && pattern.test(text)))
}
