import { useEffect, useMemo, useState } from 'react'
import { View } from 'nitro-ui-renderer'
import {
  KARANA_EN, KARANA_NE, NAKSHATRA_EN, NAKSHATRA_NE, YOGA_EN, YOGA_NE, tithiName,
} from '../lib/astro'
import { weekdayName } from '../lib/format'
import { dayToBs } from '../lib/bs'
import { nationalDay } from '../lib/national'
import { digits, tr, type Lang } from '../lib/i18n'
import { limbOrder, nepalClock, panchangTimes, type Limb } from '../lib/panchangTimes'
import { Segmented } from './components'
import { T } from './T'
import { TithiSchedule } from './TithiSchedule'
import { useTheme } from './theme'

type Props = { day: number; primary: 'bs' | 'ad'; lang: Lang; bare?: boolean }

export function PanchangSchedule({ day, lang, primary, bare }: Props) {
  const t = useTheme()
  const ne = lang === 'ne'
  const year = digits(dayToBs(day)?.y ?? '', lang)
  const source = nationalDay(day)
    ? ne ? `राष्ट्रिय पञ्चाङ्ग ${year} · नेपाल पञ्चाङ्ग निर्णायक विकास समिति` : `National Panchang ${year} BS · Nepal Panchanga Nirnayak Samitee`
    : ne ? 'गणना गरिएको तिथि · नासा जेपीएल DE440s' : 'Calculated tithi · NASA/JPL DE440s'
  const [tab, setTab] = useState<'panchang' | 'tithi'>('panchang')
  return (
    <View layout={{ padding: bare ? 0 : 16, gap: 12 }} style={bare ? undefined : { background: t.groupedCard, cornerRadius: 22 }}>
      <Segmented value={tab} onChange={setTab} options={[
        { value: 'panchang', label: tr('panchang', lang) },
        { value: 'tithi', label: lang === 'ne' ? 'तिथिको समय' : 'Tithi timings' },
      ]} />
      {tab === 'panchang'
        ? <Timeline day={day} lang={lang} />
        : <TithiSchedule day={day} primary={primary} lang={lang} bare />}
      <T size="caption" color={t.muted}>{source}</T>
    </View>
  )
}

function Timeline({ day, lang }: Pick<Props, 'day' | 'lang'>) {
  const t = useTheme()
  const ne = lang === 'ne'
  const { start, end, initial, changes } = useMemo(() => panchangTimes(day), [day])
  const [, refresh] = useState(0)
  const now = Date.now()
  const live = now >= start && now < end
  useEffect(() => {
    if (!live) return
    const timer = setInterval(() => refresh(n => n + 1), 60000)
    return () => clearInterval(timer)
  }, [live])
  const moments = new Map<number, typeof changes>()
  for (const change of changes) {
    const group = moments.get(change.at)
    if (group) group.push(change)
    else moments.set(change.at, [change])
  }
  const next = live ? changes.find(c => c.at > now)?.at : undefined
  const label = (key: Limb) => tr(key === 'tithi' ? 'tithiLabel' : key, lang)
  const name = (key: Limb, index: number) => {
    switch (key) {
      case 'tithi': return `${tr(index < 15 ? 'shukla' : 'krishna', lang)} ${tithiName(index, ne)}`
      case 'nakshatra': return (ne ? NAKSHATRA_NE : NAKSHATRA_EN)[index]!
      case 'yoga': return (ne ? YOGA_NE : YOGA_EN)[index]!
      case 'karana': return (ne ? KARANA_NE : KARANA_EN)[index]!
    }
  }
  const rise = nepalClock(start, lang).label
  return (
    <View layout={{ gap: 12 }}>
      <View layout={{ padding: 13, gap: 7 }} style={{ background: t.card, cornerRadius: 16 }}>
        <T size="footnote" weight="semibold" color={t.primaryText}>
          {`${weekdayName(day, lang)} · ${tr('sunrise', lang)} ${rise}`}
        </T>
        {limbOrder.map(key => (
          <View key={key} layout={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T size="sm" color={t.secondary} layout={{ width: 90 }}>{label(key)}</T>
            <T weight="semibold" layout={{ flex: 1 }} textAlign="end">{name(key, initial[key])}</T>
          </View>
        ))}
      </View>
      <T size="footnote" weight="semibold" color={t.secondary}>
        {ne ? 'अर्को सूर्योदयसम्म · नेपाल समय' : 'Until next sunrise · Nepal time'}
      </T>
      <View>
        {Array.from(moments, ([at, group], i) => {
          const clock = nepalClock(at, lang)
          const last = i === moments.size - 1
          const active = next === at
          const color = active ? t.primaryText : t.secondary
          return (
            <View key={at} layout={{ flexDirection: 'row', gap: 10 }}>
              <View layout={{ width: 68, alignItems: 'flex-end' }}>
                <T weight="semibold" color={color}>{clock.label}</T>
                {clock.day > day && <T size="caption" color={color}>{ne ? 'भोलिपल्ट' : 'Next day'}</T>}
                {active && <T size="caption" weight="bold" color={color}>{ne ? 'अब' : 'Next'}</T>}
              </View>
              <View layout={{ width: 10, alignItems: 'center' }}>
                <View layout={{ width: 10, height: 10, marginTop: 6 }} style={{ cornerRadius: 5, background: active ? t.primary : t.iconMuted }} />
                {!last && <View layout={{ width: 2, flex: 1, marginTop: 4 }} style={{ background: t.separator }} />}
              </View>
              <View layout={{ flex: 1, paddingBottom: last ? 0 : 14, gap: 8 }}>
                {group.map(({ limb, before, after }) => (
                  <View key={limb} layout={{ gap: 2 }}>
                    <T size="footnote" color={t.secondary}>{`${label(limb)} · ${name(limb, before)}`}</T>
                    <T weight="semibold" color={active ? t.primaryText : t.foreground}>
                      {`${ne ? 'उपरान्त' : 'Then'} ${name(limb, after)}`}
                    </T>
                  </View>
                ))}
              </View>
            </View>
          )
        })}
      </View>
      <T size="caption" color={t.muted}>
        {nationalDay(day)
          ? ne ? 'काठमाडौं · योग गणना गरिएको हो।' : 'Kathmandu · Yoga is calculated.'
          : ne ? 'काठमाडौं · लाहिरी अयनांश · अनुमानित समय' : 'Kathmandu · Lahiri ayanamsa · Approximate times'}
      </T>
    </View>
  )
}
