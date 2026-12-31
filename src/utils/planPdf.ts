import { registerPlugin } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import type { PlanCopy } from '../pdf/planDocument'
import { isPhoneApp } from './platform'

/** Our own Android code (SavePdfPlugin.java). iPhone's share menu already has Save to Files. */
const SavePdf = registerPlugin<{
  save(options: { name: string; data: string }): Promise<{ saved: boolean }>
}>('SavePdf')

const FILE_NAME = 'ClaimPath plan.pdf'
const SHARED_COPY = { path: FILE_NAME, directory: Directory.Cache }

/** Only loads the PDF maker once someone wants a PDF. */
async function makePdf(copy: PlanCopy): Promise<string> {
  const [{ buildPlanDocument }, { drawPdf }] = await Promise.all([
    import('../pdf/planDocument'),
    import('../pdf/drawPdf'),
  ])
  return drawPdf(buildPlanDocument(copy))
}

/** Opens the phone's share menu with the plan. Closing the menu without choosing is fine. */
export async function sharePlanPdf(copy: PlanCopy): Promise<void> {
  const { uri } = await Filesystem.writeFile({ ...SHARED_COPY, data: await makePdf(copy) })
  try {
    await Share.share({ title: 'ClaimPath plan', files: [uri] })
  } catch (error) {
    if (!(error instanceof Error && /cancell?ed/i.test(error.message))) throw error
  }
}

/** Android: lets someone pick where to keep the plan. False if they backed out. */
export async function savePlanPdf(copy: PlanCopy): Promise<boolean> {
  return (await SavePdf.save({ name: FILE_NAME, data: await makePdf(copy) })).saved
}

/**
 * Deletes the copy made for sharing. It has to outlast the share menu, because the other app reads
 * it afterwards, so we clear it when ClaimPath next opens or the answers are reset.
 */
export async function deletePlanPdf(): Promise<void> {
  if (!isPhoneApp) return
  try {
    await Filesystem.deleteFile(SHARED_COPY)
  } catch {
    // There usually isn't one.
  }
}
