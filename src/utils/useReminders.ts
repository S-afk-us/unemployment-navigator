import { useEffect, useRef, useState } from 'react'
import type { Reminder } from '../rules/reminders'
import { isPhoneApp } from './platform'
import { askToRemind, onReminderTapped, setReminders, type ReminderProblem } from './reminders'

/** Keeps the phone's waiting alerts matched to the plan. Does nothing on the website. */
export function useReminders(isOn: boolean, reminders: Reminder[], openPlan: () => void) {
  const [problem, setProblem] = useState<ReminderProblem>(null)
  const wanted = isOn ? reminders : []
  const wantedText = JSON.stringify(wanted)
  const sentText = useRef('[]')
  const latest = useRef({ wanted, openPlan })

  useEffect(() => {
    latest.current = { wanted, openPlan }
  })

  useEffect(() => {
    if (!isPhoneApp || sentText.current === wantedText) return
    sentText.current = wantedText
    void setReminders(latest.current.wanted).then(setProblem)
  }, [wantedText])

  useEffect(() => {
    if (!isPhoneApp) return
    // Alerts may have been blocked or allowed in the phone's settings in the meantime.
    const checkAgain = () => {
      if (document.visibilityState !== 'visible' || latest.current.wanted.length === 0) return
      void setReminders(latest.current.wanted).then(setProblem)
    }
    document.addEventListener('visibilitychange', checkAgain)
    const stopListening = onReminderTapped(() => latest.current.openPlan())
    return () => {
      document.removeEventListener('visibilitychange', checkAgain)
      stopListening()
    }
  }, [])

  /** True if the phone allows alerts, so they can be turned on. */
  const askPermission = async (): Promise<boolean> => {
    const isAllowed = await askToRemind()
    setProblem(isAllowed ? null : 'blocked')
    return isAllowed
  }

  return { problem, askPermission }
}
