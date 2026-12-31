import { expect, test } from 'bun:test'
import { nationalDay, patroSpans, patroTithiAt } from '../src/lib/national'
import { tithiKey } from '../src/lib/tithiRepeat'
import { adToDay, bsToDay } from '../src/lib/bs'
import { nepalClock, panchangTimes } from '../src/lib/panchangTimes'

test('Kathmandu transitions agree with independent Lahiri positions within two minutes', () => {
  // Swiss Ephemeris Moshier, geocentric, FLG_SIDEREAL, SIDM_LAHIRI.
  // UTC seconds for Moon−Sun 264°, Sun+Moon 53⅓°, Moon 160°, Moon−Sun 270°.
  const day = adToDay(2026, 12, 30)
  const { initial, changes } = panchangTimes(day, 'astronomical')
  expect(initial).toEqual({ tithi: 21, nakshatra: 11, yoga: 3, karana: 0 })
  expect(changes.map(c => c.limb)).toEqual(['tithi', 'karana', 'yoga', 'nakshatra', 'karana'])
  const seconds = [1798614416, 1798614416, 1798618292, 1798625223, 1798657169]
  changes.forEach((c, i) => expect(Math.abs(c.at / 1000 - seconds[i]!)).toBeLessThan(120))
  expect(nepalClock(changes[4]!.at, 'en').day).toBe(day + 1)
})

test('changes carry through to the next sunrise including short and long tithis', () => {
  const counts = new Set<number>()
  let day = adToDay(2026, 1, 1)
  let previous = panchangTimes(day).initial
  for (; day < adToDay(2027, 1, 1); day++) {
    const { start, end, initial, changes } = panchangTimes(day)
    expect(initial).toEqual(previous)
    let last = start
    counts.add(changes.filter(c => c.limb === 'tithi').length)
    for (const c of changes) {
      expect(c.at).toBeGreaterThanOrEqual(last)
      expect(c.at).toBeLessThan(end)
      expect(c.before).toBe(previous[c.limb])
      previous[c.limb] = c.after
      if (c.limb === 'tithi') expect(changes.some(k => k.limb === 'karana' && k.at === c.at)).toBe(true)
      last = c.at
    }
  }
  expect([...counts].sort()).toEqual([0, 1, 2])
})

test('Nepal clock rounds across midnight and uses Nepali digits', () => {
  expect(nepalClock(Date.UTC(2026, 11, 30, 18, 14, 40), 'ne')).toEqual({
    day: adToDay(2026, 12, 31), minutes: 0, label: '००:००',
  })
})

test('national Panchang timings use the Nepal tables, including both Purnima-day endings', () => {
  const day = adToDay(2026, 12, 24)
  const times = panchangTimes(day)
  expect(times.initial.tithi).toBe(14)
  expect(times.changes.filter(c => c.limb === 'tithi').map(c => nepalClock(c.at, 'en'))).toEqual([
    { day, minutes: 480, label: '08:00' }, { day: day + 1, minutes: 339, label: '05:39' },
  ])
  expect(patroSpans(day).map(s => s.tithi)).toEqual([14, 15, 16])
  expect(patroSpans(day + 1)[0]).toEqual(patroSpans(day)[2]!)
  expect(nepalClock(patroSpans(day + 6)[0]!.end, 'en').label).toBe('18:17')
  expect(nepalClock(patroSpans(adToDay(2026, 1, 1))[0]!.end, 'en').label).toBe('20:39')
})

test('one Tritiya is shared by two Kathmandu sunrises in January 2027', () => {
  const day = adToDay(2027, 1, 10)
  const spans = patroSpans(day)
  expect(spans.map(s => s.tithi)).toEqual([2])
  expect(patroSpans(day + 1)[0]).toEqual(spans[0]!)
  expect(nepalClock(spans[0]!.end, 'en')).toEqual({ day: day + 1, minutes: 430, label: '07:10' })
})

test('published and projected spans agree with sunrise labels throughout 2026–2084 BS end', () => {
  const projected = bsToDay(2084, 1, 1)
  const counts = [0, 0, 0]
  for (let day = adToDay(2026, 1, 1); day < bsToDay(2085, 1, 1); day++) {
    expect(Boolean(nationalDay(day))).toBe(day < projected)
    const spans = patroSpans(day)
    const { initial, start, end, changes } = panchangTimes(day)
    counts[spans.length - 1] = counts[spans.length - 1]! + 1
    expect(spans[0]!.tithi).toBe(tithiKey(day).tithi)
    expect(spans[0]!.tithi).toBe(initial.tithi)
    expect(spans[0]!.start).toBeLessThanOrEqual(start)
    expect(spans.at(-1)!.end).toBeGreaterThanOrEqual(end)
    expect(spans.at(-1)).toEqual(patroSpans(day + 1)[0]!)
    for (const span of spans) {
      expect(patroTithiAt(span.start)).toBe(span.tithi)
      expect(patroTithiAt(span.end - 1)).toBe(span.tithi)
      expect(patroTithiAt(span.end)).toBe((span.tithi + 1) % 30)
    }
    for (const c of changes) {
      expect(c.at >= start && c.at < end).toBe(true)
      expect(initial[c.limb]).toBe(c.before)
      initial[c.limb] = c.after
    }
    expect(initial).toEqual(panchangTimes(day + 1).initial)
  }
  expect(counts).toEqual([21, 778, 34])
})
