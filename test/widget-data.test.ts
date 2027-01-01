import { expect, mock, test } from 'bun:test'
import { bsToDay } from '../src/lib/bs'

mock.module('nitro-mmkv', () => import('../server/worker/mmkv-stub'))
const { widgetData } = await import('../assets/widgetData')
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
