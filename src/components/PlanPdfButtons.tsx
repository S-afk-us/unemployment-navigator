import { useRef, useState } from 'react'
import { Download, Share } from 'lucide-react'
import type { PlanCopy } from '../pdf/planDocument'
import { isAndroidApp } from '../utils/platform'
import { savePlanPdf, sharePlanPdf } from '../utils/planPdf'

type Status = 'idle' | 'working' | 'saved' | 'failed'

const STATUS_TEXT: Record<Status, string> = {
  idle: '',
  working: 'Making your PDF…',
  saved: 'Your PDF is saved.',
  failed: 'Something went wrong with your PDF. Try again.',
}

/** The apps' version of printing: a PDF to keep, send, or print from the phone's own menu. */
export function PlanPdfButtons({ className, ...copy }: PlanCopy & { className: string }) {
  const [status, setStatus] = useState<Status>('idle')
  // Phones can only show one share menu at a time, so a second quick tap is ignored.
  const isBusy = useRef(false)

  const run = async (task: () => Promise<Status>) => {
    if (isBusy.current) return
    isBusy.current = true
    setStatus('working')
    try {
      setStatus(await task())
    } catch {
      setStatus('failed')
    }
    isBusy.current = false
  }

  const share = async (): Promise<Status> => {
    await sharePlanPdf(copy)
    return 'idle'
  }
  const save = async (): Promise<Status> => ((await savePlanPdf(copy)) ? 'saved' : 'idle')

  return (
    <>
      {isAndroidApp && (
        <button type="button" onClick={() => void run(save)} className={className}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Save PDF
        </button>
      )}
      <button type="button" onClick={() => void run(share)} className={className}>
        <Share className="h-4 w-4" aria-hidden="true" />
        {isAndroidApp ? 'Share PDF' : 'Save or share PDF'}
      </button>
      <p
        role="status"
        className={`text-base ${status === 'failed' ? 'font-semibold text-rose-700' : 'text-slate-700'}`}
      >
        {STATUS_TEXT[status]}
      </p>
    </>
  )
}
