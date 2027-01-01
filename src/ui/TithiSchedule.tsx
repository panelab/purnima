import type { ReactNode } from 'react'
import { View } from 'nitro-ui-renderer'
import { tithiName } from '../lib/astro'
import { civilDay, nepalTime, shareOf, tithiAt, type Stretch } from '../lib/dayTimeline'
import { adLabel, bsLabel } from '../lib/format'
import { digits, tr, type Lang } from '../lib/i18n'
import { explain } from './ExplainSheet'
import { MoonGlyph } from './MoonGlyph'
import { Pressable } from './Pressable'
import { T } from './T'
import { useTheme } from './theme'
import { useNow } from './useNow'

/** "5h 48m left", then minutes in the last hour. */
function timeLeft(ms: number, lang: Lang): string {
  const min = Math.max(1, Math.ceil(ms / 60000))
  const h = Math.floor(min / 60)
  const m = min % 60
  if (lang === 'ne') return `${[h > 0 ? `${digits(h, lang)} घण्टा` : '', m > 0 ? `${digits(m, lang)} मिनेट` : ''].filter(Boolean).join(' ')} बाँकी`
  return `${[h > 0 ? `${h}h` : '', m > 0 ? `${m}m` : ''].filter(Boolean).join(' ')} left`
}

/** The moon beside the tithi's name. */
export const TITHI_MOON = 68

/**
 * One tithi to read at a glance: the running one today, the one at sunrise on any other day, with when it
 * ends. Today also shows how far along it is. The day's other tithis are short rows under it. Times are
 * the national Panchang's where it is published, else JPL crossings. A tap explains the tithi.
 */
export function TithiSchedule({ day, primary, lang, moon }: { day: number; primary: 'bs' | 'ad'; lang: Lang; /** Instead of the still moon. */ moon?: (tithi: number) => ReactNode }) {
  const t = useTheme()
  const ne = lang === 'ne'
  const civil = civilDay(day)
  const now = useNow(civil.start, civil.end)
  const { main, live, sunrise, later } = tithiAt(day, now)
  const clock = (ms: number) => {
    const at = nepalTime(ms, lang)
    if (at.day === day) return at.label
    const date = live && at.day === day + 1 ? (ne ? 'भोलि' : 'tomorrow') : (primary === 'bs' && bsLabel(at.day, lang)) || adLabel(at.day, lang)
    return `${date}, ${at.label}`
  }
  const until = (ms: number) => (ne ? `${clock(ms)} सम्म` : `Until ${clock(ms)}`)
  const open = (i: number) => explain({ kind: 'tithi', tithi: i }, lang)

  const rows: { label: string; time?: string; s: Stretch }[] = []
  if (sunrise.start !== main.start) rows.push({ label: ne ? 'सूर्योदयमा' : 'At sunrise', time: until(sunrise.end), s: sunrise })
  // The first one starts when the big one ends, which is already said.
  later.forEach((s, i) => rows.push({ label: i === 0 ? tr('next', lang) : ne ? 'त्यसपछि' : 'Then', time: i === 0 ? undefined : ne ? `${clock(s.start)} देखि` : `From ${clock(s.start)}`, s }))

  return (
    <View layout={{ gap: 16 }}>
      <View layout={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => open(main.index)} haptic="selection" pressScale={0.98} layout={{ flex: 1, gap: 2 }}>
          <T size="footnote" weight="semibold" color={live ? t.primaryText : t.secondary}>{live ? (ne ? 'अहिलेको तिथि' : 'Tithi now') : ne ? 'सूर्योदयको तिथि' : 'Tithi at sunrise'}</T>
          <T size="large" weight="bold" color={t.foreground}>{tithiName(main.index, ne)}</T>
          <T size="sm" color={t.secondary}>{`${tr(main.index < 15 ? 'shukla' : 'krishna', lang)} ${tr('paksha', lang)} · ${digits((main.index % 15) + 1, lang)}/${digits(15, lang)}`}</T>
          <T weight="semibold" color={t.foreground} layout={{ paddingTop: 4 }}>{until(main.end)}</T>
        </Pressable>
        {moon?.(main.index) ?? <MoonGlyph tithi={main.index} size={TITHI_MOON} dark={t.dark} sphere />}
      </View>
      {live && (
        <View layout={{ gap: 8 }}>
          <View layout={{ height: 8, overflow: 'hidden' }} style={{ background: t.selected, cornerRadius: 4 }}>
            <View layout={{ height: 8, minWidth: 8, width: `${shareOf(now, main.start, main.end) * 100}%` }} style={{ background: t.primary, cornerRadius: 4 }} />
          </View>
          <View layout={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <T size="footnote" color={t.secondary} layout={{ flexShrink: 1 }}>{ne ? `${clock(main.start)} मा सुरु` : `Started ${clock(main.start)}`}</T>
            <T size="footnote" weight="semibold" color={t.primaryText}>{timeLeft(main.end - now, lang)}</T>
          </View>
        </View>
      )}
      {rows.length > 0 && (
        <View layout={{ gap: 2 }}>
          <View layout={{ height: 1, marginBottom: 6 }} style={{ background: t.separator }} />
          {rows.map((r) => (
            <Pressable key={r.s.start} onPress={() => open(r.s.index)} haptic="selection" pressScale={0.98}
              layout={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36 }}>
              <T size="sm" color={t.secondary} layout={{ width: '30%' }}>{r.label}</T>
              <T weight="semibold" color={t.foreground}>{tithiName(r.s.index, ne)}</T>
              {r.time !== undefined && <T size="footnote" color={t.secondary} layout={{ flex: 1 }}>{r.time}</T>}
            </Pressable>
          ))}
        </View>
      )}
      {[main, sunrise].some((s) => s.index % 15 === 10) && <T size="footnote" color={t.secondary}>{ne ? 'व्रत र पारणको समयका लागि आफ्नो परम्पराको पञ्चाङ्ग हेर्नुहोस्।' : 'For fasting and parana, confirm the observance times in your tradition’s panchang.'}</T>}
    </View>
  )
}
