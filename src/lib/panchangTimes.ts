import {
  DELTA_T_DAYS, NPT_OFFSET_MIN, jdFromMs, karanaAtMs, karanaIndex, limbs, nakshatraAt,
  sunriseMs, tithiAtMs, tithiEndMs, yogaAt,
} from './astro'
import { nationalDay, nationalInstant, patroSunrise } from './national'
import { digits, type Lang } from './i18n'

const jde = (ms: number) => jdFromMs(ms) + DELTA_T_DAYS
const readers = {
  tithi: tithiAtMs,
  nakshatra: (ms: number) => nakshatraAt(jde(ms)),
  yoga: (ms: number) => yogaAt(jde(ms)),
  karana: karanaAtMs,
}
export type Limb = keyof typeof readers
export const limbOrder = Object.keys(readers) as Limb[]
type Change = { at: number; limb: Limb; before: number; after: number }

/** A panchang day runs from Kathmandu sunrise up to, excluding, the next sunrise. */
export function panchangTimes(day: number, basis: 'patro' | 'astronomical' = 'patro') {
  const row = basis === 'patro' ? nationalDay(day) : undefined
  const rise = basis === 'patro' ? patroSunrise : sunriseMs
  const start = rise(day)
  const end = rise(day + 1)
  const initial = { tithi: tithiAtMs(start), ...limbs(day) }
  const changes: Change[] = []
  if (row) {
    const [, , tithi, ends, nakshatra, stars, secondHalf, halves] = row
    const half = tithi * 2 + secondHalf
    initial.tithi = tithi
    initial.nakshatra = nakshatra
    initial.karana = karanaIndex(half)
    initial.yoga = readers.yoga(start)
    function append(limb: Limb, minutes: number[], index: (i: number) => number) {
      minutes.forEach((m, i) => changes.push({
        at: nationalInstant(day, m), limb, before: index(i), after: index(i + 1),
      }))
    }
    append('tithi', ends, i => (tithi + i) % 30)
    append('nakshatra', stars, i => (nakshatra + i) % 27)
    append('karana', [...ends, ...halves].sort((a, b) => a - b), i => karanaIndex((half + i) % 60))
  }
  for (const limb of limbOrder) {
    if (row && limb !== 'yoga') continue
    const read = readers[limb]
    let before = initial[limb]
    let cursor = start
    // Six hours is shorter than even the shortest karana. Bracket each
    // transition separately so a day with three changes loses none.
    while (cursor < end - 1) {
      let hi = Math.min(cursor + 6 * 3600000, end - 1)
      const after = read(hi)
      if (after !== before) {
        const edge = limb === 'tithi' || limb === 'karana' ? tithiEndMs(cursor) : Infinity
        if (edge <= hi) {
          hi = edge
        } else {
          let lo = cursor
          while (hi - lo > 1) {
            const mid = Math.floor((lo + hi) / 2)
            if (read(mid) === before) lo = mid
            else hi = mid
          }
        }
        changes.push({ at: hi, limb, before, after })
        before = after
      }
      cursor = hi
    }
  }
  changes.sort((a, b) => a.at - b.at)
  return { start, end, initial, changes }
}

export function nepalClock(ms: number, lang: Lang) {
  const minute = Math.round(ms / 60000) + NPT_OFFSET_MIN
  const day = Math.floor(minute / 1440)
  const time = minute - day * 1440
  const pad = (n: number) => digits(String(n).padStart(2, '0'), lang)
  return { day, minutes: time, label: `${pad(Math.floor(time / 60))}:${pad(time % 60)}` }
}
