import { useEffect, useState } from 'react'

/** The time now, once a minute while `start` to `end` is running; any other day has no timer. */
export function useNow(start: number, end: number): number {
  const [now, setNow] = useState(() => Date.now())
  const live = now >= start && now < end
  useEffect(() => {
    setNow(Date.now())
    if (!live) return
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [live, start, end])
  return now
}
