/**
 * A panchang day as shares of one bar: sunrise is 0 and the next sunrise is 1. The tithi bar and the
 * panchang lanes use the same scale, so a change at 3 PM is at the same place in all of them.
 */

import { localSunriseMs, localSunsetMs, sunPlaceKey } from './astro'
import { BoundedCache } from './cache'
import { formatClock, formatTime } from './format'
import type { Lang } from './i18n'
import { nationalInstant, patroSpans, patroSunrise, patroSunset } from './national'
import { nepalClock, panchangTimes, type Limb } from './panchangTimes'

export interface Stretch {
  readonly index: number
  /** When it really starts and ends, which can be outside this day. */
  readonly start: number
  readonly end: number
  /** Its part of the bar, 0 to 1. */
  readonly left: number
  readonly width: number
}

export interface TithiDay {
  readonly rise: number
  readonly nextRise: number
  readonly stretches: readonly Stretch[]
  /** Noon, 6 PM and midnight. */
  readonly ticks: readonly { readonly hour: number; readonly left: number }[]
}

export type LaneLimb = Exclude<Limb, 'tithi'>
export const LANES: readonly LaneLimb[] = ['nakshatra', 'yoga', 'karana']

export function shareOf(ms: number, rise: number, nextRise: number): number {
  return Math.min(1, Math.max(0, (ms - rise) / (nextRise - rise)))
}

function stretch(index: number, start: number, end: number, rise: number, nextRise: number): Stretch {
  const left = shareOf(start, rise, nextRise)
  return { index, start, end, left, width: shareOf(end, rise, nextRise) - left }
}

const days = new BoundedCache<number, TithiDay>(64)
const lanes = new BoundedCache<number, Record<LaneLimb, readonly Stretch[]>>(32)

export function tithiDay(day: number): TithiDay {
  const hit = days.get(day)
  if (hit !== undefined) return hit
  const rise = patroSunrise(day)
  const nextRise = patroSunrise(day + 1)
  const out: TithiDay = {
    rise,
    nextRise,
    stretches: patroSpans(day).map((s) => stretch(s.tithi, s.start, s.end, rise, nextRise)),
    ticks: [12, 18, 24].map((h) => ({ hour: h % 24, left: shareOf(nationalInstant(day, h * 60), rise, nextRise) })),
  }
  days.set(day, out)
  return out
}

/** Nakshatra, yoga and karana from sunrise to sunrise. */
export function panchangLanes(day: number): Record<LaneLimb, readonly Stretch[]> {
  const hit = lanes.get(day)
  if (hit !== undefined) return hit
  const { start, end, initial, changes } = panchangTimes(day)
  const lane = (limb: LaneLimb) => {
    const list: Stretch[] = []
    let index = initial[limb]
    let from = start
    for (const c of changes) {
      if (c.limb !== limb) continue
      list.push(stretch(index, from, c.at, start, end))
      index = c.after
      from = c.at
    }
    list.push(stretch(index, from, end, start, end))
    return list
  }
  const out = { nakshatra: lane('nakshatra'), yoga: lane('yoga'), karana: lane('karana') }
  lanes.set(day, out)
  return out
}

/** Nepal time the way the rest of the app writes it ("5:02 PM"), with the civil day it falls on. */
export function nepalTime(ms: number, lang: Lang): { readonly day: number; readonly label: string } {
  const { day, minutes } = nepalClock(ms, lang)
  return { day, label: formatClock(Math.floor(minutes / 60), minutes % 60, lang) }
}

/** The bar's hour marks, without minutes: "6 PM", "बेलुका ६". */
export function hourLabel(hour: number, lang: Lang): string {
  return formatClock(hour, 0, lang).replace(lang === 'ne' ? /:००$/ : /:00/, '')
}

/** Sunrise and sunset: the Panchang's, on Nepal's clock, until a location is known; then there, on the phone's. */
export function sunTimes(day: number, lang: Lang): { readonly rise: string; readonly set: string } {
  if (sunPlaceKey() === '') return { rise: nepalTime(patroSunrise(day), lang).label, set: nepalTime(patroSunset(day), lang).label }
  return { rise: formatTime(localSunriseMs(day), lang), set: formatTime(localSunsetMs(day), lang) }
}
