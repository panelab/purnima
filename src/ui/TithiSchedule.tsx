import { View } from 'nitro-ui-renderer'
import { tithiName } from '../lib/astro'
import { nepalTime, tithiDay } from '../lib/dayTimeline'
import { adLabel, bsLabel } from '../lib/format'
import { digits, tr, type Lang } from '../lib/i18n'
import { patroDate } from '../lib/tithiRepeat'
import { DayAxis, DayBar, useNow } from './DayBar'
import { explain } from './ExplainSheet'
import { MoonGlyph } from './MoonGlyph'
import { Pressable } from './Pressable'
import { T } from './T'
import { useTheme } from './theme'

/** "5h 48m left", then minutes in the last hour. */
function timeLeft(ms: number, lang: Lang): string {
  const min = Math.max(1, Math.ceil(ms / 60000))
  const h = Math.floor(min / 60)
  const m = min % 60
  if (lang === 'ne') return `${[h > 0 ? `${digits(h, lang)} घण्टा` : '', m > 0 ? `${digits(m, lang)} मिनेट` : ''].filter(Boolean).join(' ')} बाँकी`
  return `${[h > 0 ? `${h}h` : '', m > 0 ? `${m}m` : ''].filter(Boolean).join(' ')} left`
}

/**
 * The day's tithis: a bar from sunrise to sunrise that shows how the day is shared between them, then
 * each one with the moment it begins and the moment it ends. The running one is filled in and says how
 * long it has left. Times are the national Panchang's where it is published, else JPL crossings. A tap
 * explains the tithi.
 */
export function TithiSchedule({ day, primary, lang, title }: { day: number; primary: 'bs' | 'ad'; lang: Lang; /** Instead of the day's full tithi name, where that is already above it. */ title?: string }) {
  const t = useTheme()
  const ne = lang === 'ne'
  const { rise, nextRise, stretches, ticks } = tithiDay(day)
  const now = useNow(rise, nextRise)
  const live = now >= rise && now < nextRise
  const date = (d: number) => (primary === 'bs' && bsLabel(d, lang)) || adLabel(d, lang)
  const from = (ms: number) => {
    const at = nepalTime(ms, lang)
    const when = at.day === day ? at.label : `${date(at.day)}, ${at.label}`
    return ne ? `${when} देखि` : `From ${when}`
  }
  return (
    <View layout={{ gap: 12 }}>
      <View layout={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
        <T weight="semibold" color={t.foreground} layout={{ flex: 1 }}>{title ?? patroDate(day, lang).full}</T>
        <T size="footnote" color={t.secondary}>{ne ? 'सकिने, नेपाल समय' : 'Ends, Nepal time'}</T>
      </View>
      <View layout={{ gap: 6 }}>
        <DayBar stretches={stretches} rise={rise} nextRise={nextRise} now={now} name={(i) => tithiName(i, ne)} />
        <DayAxis ticks={ticks} lang={lang} />
      </View>
      <View>
        {stretches.map((s) => {
          const end = nepalTime(s.end, lang)
          const running = live && now >= s.start && now < s.end
          const past = live && s.end <= now
          return (
            <Pressable key={s.start} onPress={() => explain({ kind: 'tithi', tithi: s.index }, lang)} haptic="selection" pressScale={0.98}
              layout={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 6 }}>
              <MoonGlyph tithi={s.index} size={28} dark={t.dark} sphere />
              <View layout={{ flex: 1 }}>
                <T weight={running ? 'bold' : 'medium'} color={past ? t.secondary : t.foreground}>{`${tr(s.index < 15 ? 'shukla' : 'krishna', lang)} ${tithiName(s.index, ne)}`}</T>
                <T size="footnote" color={t.secondary}>{from(s.start)}</T>
              </View>
              <View layout={{ alignItems: 'flex-end', maxWidth: '40%' }}>
                <T weight={running ? 'bold' : 'medium'} color={past ? t.secondary : t.foreground} textAlign="end">{end.label}</T>
                {(running || end.day !== day) && (
                  <T size="footnote" weight={running ? 'semibold' : 'regular'} color={running ? t.primaryText : t.secondary} textAlign="end">
                    {[end.day !== day ? date(end.day) : '', running ? timeLeft(s.end - now, lang) : ''].filter(Boolean).join(', ')}
                  </T>
                )}
              </View>
            </Pressable>
          )
        })}
      </View>
      {stretches.some((s) => s.index % 15 === 10) && <T size="footnote" color={t.secondary}>{ne ? 'व्रत र पारणको समयका लागि आफ्नो परम्पराको पञ्चाङ्ग हेर्नुहोस्।' : 'For fasting and parana, confirm the observance times in your tradition’s panchang.'}</T>}
    </View>
  )
}
