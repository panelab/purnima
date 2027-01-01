/**
 * What the home screen widgets know, as the lines of months.txt:
 *   0  day number of 1970-01-01 BS
 *   1  each BS month's length less 29, one digit a month
 *   2  day number of the first tithi
 *   3  each day's tithi, 0 to 29, one base-36 character a day
 *   4  when tithis change: the first one's number | the minute it began, from 1970 in UTC | then how many
 *      minutes each lasts, three base-36 characters a tithi, one after another without a gap
 *   5+ a public holiday each: days after line 2 | English | Nepali
 */
import { panchang } from '../src/lib/astro'
import { bsMaxYear, bsMonthLength, bsToDay } from '../src/lib/bs'
import { patroSpans } from '../src/lib/national'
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
  return [bsToDay(1970, 1, 1), digits, first, tithis, tithiTimes(first, last), ...holidays].join('\n')
}

function tithiTimes(first: number, last: number): string {
  // Rounded like the app's own clock (nepalClock), so both show the same minute.
  const minute = (ms: number) => Math.round(ms / 60000)
  const from = patroSpans(first)[0]!
  let at = minute(from.start)
  let lengths = ''
  for (let day = first; day <= last; day++) {
    for (const s of patroSpans(day)) {
      const end = minute(s.end)
      // The one running over sunrise is in both days.
      if (end <= at) continue
      lengths += (end - at).toString(36).padStart(3, '0')
      at = end
    }
  }
  return [from.tithi, minute(from.start), lengths].join('|')
}
