import { expect, mock, test } from 'bun:test'
import { bsToDay } from '../src/lib/bs'

mock.module('nitro-mmkv', () => import('../server/worker/mmkv-stub'))
const { widgetData } = await import('../assets/widgetData')
const { tithiAt } = await import('../src/lib/dayTimeline')
const { month } = await import('../server/web/calendar/data')

const files = ['ios/PurnimaWidget/months.txt', 'android/app/src/main/res/raw/months.txt']

test('the bundled widget calendar is up to date (bun assets/widget-calendar.ts)', async () => {
  const data = widgetData()
  for (const f of files) expect(await Bun.file(f).text()).toBe(data)
})

test('widgets show the same tithis and holidays as the calendar', async () => {
  const lines = (await Bun.file(files[0]!).text()).split('\n')
  const first = Number(lines[2])
  const holidays = new Map(lines.slice(5).map((l) => { const [d, en] = l.split('|'); return [first + Number(d), en!] }))
  expect(first).toBe(bsToDay(2082, 1, 1))
  for (let m = 1; m <= 12; m++) {
    for (const c of month({ y: 2083, m }, 'bs').cells.filter((x) => x.inMonth)) {
      expect(parseInt(lines[3]![c.day - first]!, 36)).toBe(c.tithi)
      expect(holidays.get(c.day)).toBe(c.events.find((f) => f.holiday)?.en)
    }
  }
})

test('the tithi widget changes at the minute the app does', async () => {
  const [index, start, lengths] = (await Bun.file(files[0]!).text()).split('\n')[4]!.split('|')
  const widget = (now: number) => {
    let end = Number(start)
    for (let i = 0; i * 3 < lengths!.length; i++) {
      const from = end
      end += parseInt(lengths!.slice(i * 3, i * 3 + 3), 36)
      if (now < end * 60000) return { tithi: (Number(index) + i) % 30, from, end }
    }
    throw new Error('past the end')
  }
  const first = bsToDay(2083, 1, 1)
  for (let day = first; day < first + 365; day++) {
    // Noon in Nepal, and just past midnight, when yesterday's tithi still runs.
    for (const minutes of [1, 720]) {
      const now = (day * 1440 + minutes - 345) * 60000
      const { main, live } = tithiAt(day, now)
      const w = widget(now)
      expect(live).toBe(true)
      expect(w).toEqual({ tithi: main.index, from: Math.round(main.start / 60000), end: Math.round(main.end / 60000) })
    }
  }
})
