import { beforeEach, describe, expect, it, vi } from 'vitest'
import { evaluateClaimPlan } from '../rules/engine'
import { DEFAULT_INTAKE, type AnsweredIntake } from '../types/claim'

const { writeFile, deleteFile, share, save } = vi.hoisted(() => ({
  writeFile: vi.fn(async (_: { data: string }) => ({ uri: 'file:///cache/ClaimPath plan.pdf' })),
  deleteFile: vi.fn(async () => {}),
  share: vi.fn(async () => ({})),
  save: vi.fn(async (_: { data: string }) => ({ saved: true })),
}))
let isApp = true

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => isApp, getPlatform: () => 'android' },
  registerPlugin: () => ({ save }),
}))
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Filesystem: { writeFile, deleteFile },
}))
vi.mock('@capacitor/share', () => ({ Share: { share } }))

const answers = { ...DEFAULT_INTAKE, separationReason: 'layoff', claimStage: 'not_yet' } as AnsweredIntake
const COPY = {
  plan: evaluateClaimPlan(answers),
  intake: answers,
  completedActionIds: [],
  checkedDocumentIds: [],
}
const isPdf = (base64: string) => atob(base64).startsWith('%PDF-')

beforeEach(() => {
  vi.clearAllMocks()
  vi.resetModules()
  isApp = true
})

describe('sharing the plan', () => {
  it('shares a real PDF file from the phone’s temporary folder', async () => {
    await (await import('./planPdf')).sharePlanPdf(COPY)
    expect(writeFile).toHaveBeenCalledWith(expect.objectContaining({ directory: 'CACHE' }))
    expect(isPdf(writeFile.mock.calls[0][0].data)).toBe(true)
    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({ files: ['file:///cache/ClaimPath plan.pdf'] }),
    )
  })

  it('treats closing the share menu as fine, and reports anything else', async () => {
    const { sharePlanPdf } = await import('./planPdf')
    share.mockRejectedValueOnce(new Error('Share canceled'))
    await expect(sharePlanPdf(COPY)).resolves.toBeUndefined()
    share.mockRejectedValueOnce(new Error('No app found'))
    await expect(sharePlanPdf(COPY)).rejects.toThrow('No app found')
    writeFile.mockRejectedValueOnce(new Error('disk full'))
    await expect(sharePlanPdf(COPY)).rejects.toThrow('disk full')
  })
})

it('says whether Android saved the plan', async () => {
  const { savePlanPdf } = await import('./planPdf')
  expect(await savePlanPdf(COPY)).toBe(true)
  expect(isPdf(save.mock.calls[0][0].data)).toBe(true)
  save.mockResolvedValueOnce({ saved: false })
  expect(await savePlanPdf(COPY)).toBe(false)
})

it('clears the shared copy in the apps, and never touches files on the website', async () => {
  deleteFile.mockRejectedValueOnce(new Error('no such file'))
  await expect((await import('./planPdf')).deletePlanPdf()).resolves.toBeUndefined()
  expect(deleteFile).toHaveBeenCalledOnce()

  vi.resetModules()
  isApp = false
  await (await import('./planPdf')).deletePlanPdf()
  expect(deleteFile).toHaveBeenCalledOnce()
})
