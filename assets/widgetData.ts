/**
 * What the home screen widgets know, as the lines of months.txt:
 *   0  day number of 1970-01-01 BS
 *   1  each BS month's length less 29, one digit a month
 *   2  day number of the first tithi
 *   3  each day's tithi, 0 to 29, one base-36 character a day
 *   4+ a public holiday each: days after line 2 | English | Nepali
 */
import { panchang } from '../src/lib/astro'
import { bsMaxYear, bsMonthLength, bsToDay } from '../src/lib/bs'
import { calendarTithi, eventsOn } from '../src/lib/remote'

/** The first BS year with tithis and holidays. Widgets start on today, so older years are only their dates. */
const FROM = 2082

export function widgetData(): string {
  let digits = ''
  for (let y = 1970; y <= bsMaxYear(); y++) {
    for (let m = 1; m <= 12; m++) digits += String(bsMonthLength(y, m) - 29)
  }
  const first = bsToDay(FROM, 1, 1)
  const last = bsToDay(bsMaxYear(), 12, 1) + bsMonthLength(bsMaxYear(), 12) - 1
  let tithis = ''
  const holidays: string[] = []
  for (let day = first; day <= last; day++) {
    tithis += calendarTithi(day, panchang(day).tithi).toString(36)
    const f = eventsOn(day).find((e) => e.holiday)
    if (f !== undefined) holidays.push([day - first, f.en, f.ne].join('|'))
  }
  return [bsToDay(1970, 1, 1), digits, first, tithis, ...holidays].join('\n')
}
