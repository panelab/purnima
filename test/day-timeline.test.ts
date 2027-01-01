import { expect, test } from 'bun:test'
import { adToDay, bsToDay } from '../src/lib/bs'
import { contrast, inkOn } from '../src/lib/contrast'
import { LANES, hourLabel, nepalTime, panchangLanes, sunTimes, tithiAt, tithiDay, type Stretch } from '../src/lib/dayTimeline'
import { OCCASIONS } from '../src/lib/occasions'

/** The stretches fill the bar from sunrise to sunrise with no gap or overlap. */
function fills(list: readonly Stretch[]) {
  let at = 0
  for (const s of list) {
    expect(s.left).toBeCloseTo(at, 9)
    expect(s.width).toBeGreaterThanOrEqual(0)
    at += s.width
  }
  expect(at).toBeCloseTo(1, 9)
}

test('tithi and panchang bars fill every day, in published and calculated years', () => {
  for (const year of [2026, 2030]) {
    for (let day = adToDay(year, 1, 1); day < adToDay(year + 1, 1, 1); day++) {
      const t = tithiDay(day)
      fills(t.stretches)
      expect(t.ticks.map((x) => x.hour)).toEqual([12, 18, 0])
      expect(t.ticks.every((x, i) => x.left > (t.ticks[i - 1]?.left ?? 0) && x.left < 1)).toBe(true)
      const lanes = panchangLanes(day)
      for (const limb of LANES) fills(lanes[limb])
    }
  }
})

test('a skipped tithi has its own stretch, and times are written as in the rest of the app', () => {
  const day = adToDay(2026, 12, 24)
  const { stretches } = tithiDay(day)
  expect(stretches.map((s) => s.index)).toEqual([14, 15, 16])
  expect(nepalTime(stretches[0]!.end, 'en')).toEqual({ day, label: '8:00 AM' })
  expect(nepalTime(stretches[1]!.end, 'ne')).toEqual({ day: day + 1, label: 'बिहान ५:३९' })
  expect([12, 18, 0].map((h) => hourLabel(h, 'en'))).toEqual(['12 PM', '6 PM', '12 AM'])
  expect([12, 18, 0].map((h) => hourLabel(h, 'ne'))).toEqual(['दिउँसो १२', 'बेलुका ६', 'राति १२'])
})

test('every occasion theme reads: text on its accent, and its accent as text', () => {
  const ground = { light: ['#fcfcfc', '#f4f4f5'], dark: ['#0e0e10', '#1d1d20'] }
  for (const o of OCCASIONS) {
    for (const mode of ['light', 'dark'] as const) {
      const [primary, text, soft] = o[mode]
      expect([o.id, mode, contrast(primary, inkOn(primary)) >= 4.5]).toEqual([o.id, mode, true])
      for (const bg of [soft, ...ground[mode]]) expect([o.id, mode, bg, contrast(text, bg) >= 4.5]).toEqual([o.id, mode, bg, true])
    }
  }
})

test('sunrise is the Panchang one in Nepal time until a location is known', () => {
  const day = bsToDay(2083, 9, 16)
  expect(sunTimes(day, 'en')).toEqual({ rise: '6:56 AM', set: '5:17 PM' })
})

test('the tithi card leads with the one running now, and with the sunrise one on another day', () => {
  const day = adToDay(2027, 1, 1)
  const at = (d: number, h: number, m = 0) => Date.UTC(1970, 0, 1 + d, h, m) - 345 * 60000
  const read = (now: number) => {
    const { main, live, sunrise, later } = tithiAt(day, now)
    return [main.index, live, sunrise.index, later.map((s) => s.index)]
  }
  // Navami at sunrise until 5:15 PM, then Dashami until 5:30 PM the next day.
  expect(read(at(day, 18, 50))).toEqual([24, true, 23, [25]])
  expect(read(at(day, 12))).toEqual([23, true, 23, [24]])
  expect(read(at(day + 5, 12))).toEqual([23, false, 23, [24]])
  // Every minute of a day has a running tithi, before dawn too, and what follows starts after it.
  for (let d = adToDay(2026, 1, 1); d < adToDay(2027, 1, 1); d++) {
    for (const h of [0, 4, 7, 15, 23]) {
      const now = at(d, h)
      const { main, live, sunrise, later } = tithiAt(d, now)
      expect(live && main.start <= now && now < main.end).toBe(true)
      expect(later.every((s) => s.start >= main.end)).toBe(true)
      expect(later.length > 0 || sunrise.start >= main.end).toBe(true)
    }
  }
})
