import { View } from 'nitro-ui-renderer'
import { KARANA_EN, KARANA_NE, NAKSHATRA_EN, NAKSHATRA_NE, YOGA_EN, YOGA_NE } from '../lib/astro'
import { dayToBs } from '../lib/bs'
import { LANES, nepalTime, panchangLanes, tithiDay } from '../lib/dayTimeline'
import { digits, tr, type Lang } from '../lib/i18n'
import { nationalDay } from '../lib/national'
import { DayBar, useNow } from './DayBar'
import { T } from './T'
import { useTheme } from './theme'

const NAMES = {
  nakshatra: { en: NAKSHATRA_EN, ne: NAKSHATRA_NE },
  yoga: { en: YOGA_EN, ne: YOGA_NE },
  karana: { en: KARANA_EN, ne: KARANA_NE },
} as const

/** Nakshatra, yoga and karana as lanes on the tithi bar's scale, each with its changes written out. */
export function PanchangSchedule({ day, lang }: { day: number; lang: Lang }) {
  const t = useTheme()
  const ne = lang === 'ne'
  const lanes = panchangLanes(day)
  const { rise, nextRise } = tithiDay(day)
  const now = useNow(rise, nextRise)
  const year = digits(dayToBs(day)?.y ?? '', lang)
  const source = nationalDay(day)
    ? ne ? `राष्ट्रिय पञ्चाङ्ग ${year}, नेपाल पञ्चाङ्ग निर्णायक विकास समिति। काठमाडौं समय। योग गणना गरिएको हो।` : `National Panchang ${year} BS, Nepal Panchanga Nirnayak Samitee. Kathmandu time. Yoga is calculated.`
    : ne ? 'नासा जेपीएल DE440s बाट गणना गरिएको अनुमानित समय। काठमाडौं, लाहिरी अयनांश।' : 'Approximate times calculated from NASA/JPL DE440s. Kathmandu, Lahiri ayanamsa.'
  return (
    <View layout={{ gap: 18 }}>
      {LANES.map((limb) => {
        const name = (index: number) => NAMES[limb][lang][index]!
        const list = lanes[limb]
        const words = list.map((s, i) => {
          if (i === list.length - 1) return name(s.index)
          const end = nepalTime(s.end, lang)
          const when = end.day > day ? (ne ? `भोलिपल्ट ${end.label}` : `${end.label} next day`) : end.label
          return ne ? `${when} सम्म ${name(s.index)}` : `${name(s.index)} until ${when}`
        })
        return (
          <View key={limb} layout={{ gap: 6 }}>
            <T size="footnote" color={t.secondary}>{tr(limb, lang)}</T>
            <T size="sm" weight="medium" color={t.foreground}>{words.join(ne ? ', त्यसपछि ' : ', then ')}</T>
            <DayBar stretches={list} rise={rise} nextRise={nextRise} now={now} />
          </View>
        )
      })}
      <T size="caption" color={t.secondary}>{source}</T>
    </View>
  )
}
