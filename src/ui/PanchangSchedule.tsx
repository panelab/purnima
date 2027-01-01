import { View } from 'nitro-ui-renderer'
import { KARANA_EN, KARANA_NE, NAKSHATRA_EN, NAKSHATRA_NE, YOGA_EN, YOGA_NE } from '../lib/astro'
import { dayToBs } from '../lib/bs'
import { LANES, nepalTime, panchangLanes, tithiDay } from '../lib/dayTimeline'
import { digits, tr, type Lang } from '../lib/i18n'
import { nationalDay } from '../lib/national'
import { T } from './T'
import { useTheme } from './theme'
import { useNow } from './useNow'

const NAMES = {
  nakshatra: { en: NAKSHATRA_EN, ne: NAKSHATRA_NE },
  yoga: { en: YOGA_EN, ne: YOGA_NE },
  karana: { en: KARANA_EN, ne: KARANA_NE },
} as const

/** Nakshatra, yoga and karana one row each: today the running one and what follows, on another day from sunrise on. */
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
    <View layout={{ gap: 14 }}>
      {LANES.map((limb) => {
        const name = (index: number) => NAMES[limb][lang][index]!
        const at = lanes[limb].findIndex((s) => now >= s.start && now < s.end)
        const list = lanes[limb].slice(Math.max(0, at))
        const words = list.map((s, i) => {
          if (i === list.length - 1) return i === 0 ? '' : name(s.index)
          const end = nepalTime(s.end, lang)
          const when = end.day > day ? (ne ? `भोलिपल्ट ${end.label}` : `${end.label} next day`) : end.label
          if (i === 0) return ne ? `${when} सम्म` : `Until ${when}`
          return ne ? `${when} सम्म ${name(s.index)}` : `${name(s.index)} until ${when}`
        })
        const first = list[0]!
        const note = list.length > 1 ? words.join(ne ? ', त्यसपछि ' : ', then ')
          : first.start > rise ? (ne ? `${nepalTime(first.start, lang).label} देखि` : `Since ${nepalTime(first.start, lang).label}`) : ne ? 'दिनभर' : 'All day'
        return (
          <View key={limb} layout={{ flexDirection: 'row', gap: 12 }}>
            <T size="sm" color={t.secondary} layout={{ width: '30%' }}>{tr(limb, lang)}</T>
            <View layout={{ flex: 1, gap: 2 }}>
              <T weight="semibold" color={t.foreground}>{name(first.index)}</T>
              <T size="footnote" color={t.secondary}>{note}</T>
            </View>
          </View>
        )
      })}
      <T size="caption" color={t.secondary}>{source}</T>
    </View>
  )
}
