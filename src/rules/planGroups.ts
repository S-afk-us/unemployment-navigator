import type { ActionPriority } from '../types/claim'
import { findTerms, getGlossary } from './glossary'
import type { ActionPlan, GlossaryTerm, ResolvedDocument, ResolvedFlag } from './schema'

/** How the plan is divided up, on screen and in the PDF. */
export const STEP_GROUPS: Array<{ title: string; priorities: ActionPriority[] }> = [
  { title: 'Most important', priorities: ['critical'] },
  { title: 'Do these too', priorities: ['high', 'recommended'] },
  { title: 'Only if you need them', priorities: ['conditional'] },
]

export const DOCUMENT_GROUPS: Array<{
  title: string
  requirement: ResolvedDocument['requirement']
}> = [
  { title: 'You’ll need these', requirement: 'essential' },
  { title: 'Only if they apply to you', requirement: 'if_applicable' },
  { title: 'Good to have', requirement: 'helpful' },
]

/** Most serious first. */
export const FLAG_GROUPS: Array<{ title: string; severities: Array<ResolvedFlag['severity']> }> = [
  { title: 'Could affect your claim', severities: ['blocker', 'caution'] },
  { title: 'Good to know', severities: ['positive', 'info'] },
]

/** The heads-up notes in each group, most serious first. */
export function groupFlags(plan: ActionPlan): Array<{ title: string; flags: ResolvedFlag[] }> {
  return FLAG_GROUPS.map(({ title, severities }) => ({
    title,
    flags: severities.flatMap((s) => plan.eligibilityFlags.filter((f) => f.severity === s)),
  }))
}

/** Every official word the plan uses, for the list at the end of a paper copy. */
export function getPlanTerms(plan: ActionPlan): GlossaryTerm[] {
  const { intro, actions, eligibilityFlags, timeline, documents } = plan
  return findTerms(
    [JSON.stringify([intro, actions, eligibilityFlags, timeline, documents])],
    getGlossary(plan.statePack),
  )
}
