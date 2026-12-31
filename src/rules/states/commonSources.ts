import type { SourceCitation } from '../schema'

/** For help that's the same in every state. */
export const LEGAL_AID: SourceCitation = {
  label: 'USA.gov — Find Affordable Legal Aid',
  url: 'https://www.usa.gov/legal-aid',
  verifiedDate: '2026-12',
  topic: 'Free or low-cost legal help',
}

/** Table 3-7 lists every state's waiting week. */
export const STATE_LAW_COMPARISON: SourceCitation = {
  label: 'U.S. Dept. of Labor — Comparison of State Unemployment Laws (2023)',
  url: 'https://oui.doleta.gov/unemploy/pdf/uilawcompar/2023/monetary.pdf',
  verifiedDate: '2026-12',
  topic: 'Waiting week',
}
