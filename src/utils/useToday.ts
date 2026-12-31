import { useEffect, useState } from 'react'
import { daysBetween } from '../rules/dateUtils'

/** Today's date. Catches up when someone returns to an app or tab they left open for days. */
export function useToday(): Date {
  const [today, setToday] = useState(() => new Date())
  useEffect(() => {
    const catchUp = () => {
      const now = new Date()
      setToday((shown) => (daysBetween(shown, now) === 0 ? shown : now))
    }
    document.addEventListener('visibilitychange', catchUp)
    window.addEventListener('focus', catchUp)
    return () => {
      document.removeEventListener('visibilitychange', catchUp)
      window.removeEventListener('focus', catchUp)
    }
  }, [])
  return today
}
