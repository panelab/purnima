import rows from './nationalPanchang.json'
import { NPT_OFFSET_MIN, sunriseMs, sunsetMs, tithiAtMs, tithiBoundary } from './astro'
import { adToDay } from './bs'
import type { TithiSpan } from './tithiTimes'

// Nepal Panchanga Nirnayak Samitee, national Panchang 2082 and 2083.
// See server/core/COVERAGE.md for the PDF pages and extraction checks.
// Minutes from Nepal midnight retain printed hours >= 24. Empty end lists
// mean ahoratra. A pair of ends includes the intervening kshaya tithi.
type Row = [rise: number, set: number, tithi: number, ends: number[], nakshatra: number,
  nakshatraEnds: number[], secondHalf: number, halfEnds: number[]]
const first = adToDay(2025, 12, 31)
const dayMs = 86400000
export const nationalDay = (day: number) => rows[day - first] as Row | undefined
export const nationalInstant = (day: number, minute: number) => day * dayMs + (minute - NPT_OFFSET_MIN) * 60000

export function patroSunrise(day: number) {
  const row = nationalDay(day)
  return row ? nationalInstant(day, row[0]) : sunriseMs(day)
}

export function patroSunset(day: number) {
  const row = nationalDay(day)
  return row ? nationalInstant(day, row[1]) : sunsetMs(day)
}

export function patroTithi(day: number) {
  return nationalDay(day)?.[2] ?? tithiAtMs(sunriseMs(day))
}

export function patroEnds(day: number): number[] {
  const row = nationalDay(day)
  if (row) return row[3].map(minute => nationalInstant(day, minute))
  const ends: number[] = []
  const until = patroSunrise(day + 1)
  let cursor = patroSunrise(day)
  while (cursor < until) {
    const end = tithiBoundary(cursor, 1)
    if (end >= until) break
    ends.push(end)
    cursor = end + 1000
  }
  return ends
}

/** Preserve both real endpoints of a tithi across neighboring sunrise days,
 * including where the published series gives way to the ephemeris. */
export function patroSpans(day: number): TithiSpan[] {
  const ends = patroEnds(day)
  let start = patroEnds(day - 1).at(-1) ?? patroEnds(day - 2).at(-1)!
  const next = patroEnds(day + 1)[0] ?? patroEnds(day + 2)[0]!
  const firstTithi = patroTithi(day)
  return [...ends, next].map((end, i) => {
    const span = { tithi: (firstTithi + i) % 30, start, end }
    start = end
    return span
  })
}

export function patroTithiAt(ms: number) {
  let day = Math.floor((ms + NPT_OFFSET_MIN * 60000) / dayMs)
  if (ms < patroSunrise(day)) day--
  return (patroTithi(day) + patroEnds(day).filter(at => at <= ms).length) % 30
}
