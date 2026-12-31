import { View } from 'nitro-ui-renderer'
import { sunTimes } from '../lib/dayTimeline'
import { tr, type Lang } from '../lib/i18n'
import { useSettings } from '../state/settings'
import { DetailsRow } from './CalendarBits'
import { Icon, type IconName } from './Icon'
import { PanchangSchedule } from './PanchangSchedule'
import { T } from './T'
import { TithiSchedule } from './TithiSchedule'
import { useTheme } from './theme'

/** A day's tithis, its sunrise and sunset, and the rest of the panchang folded under them. The day card and the Day view share it. */
export function DaySky({ day, primary, lang }: { day: number; primary: 'bs' | 'ad'; lang: Lang }) {
  const { dayDetails } = useSettings()
  const sun = sunTimes(day, lang)
  return (
    <View layout={{ gap: 12 }}>
      <TithiSchedule day={day} primary={primary} lang={lang} />
      <View layout={{ flexDirection: 'row', gap: 12 }}>
        <Sun icon="sunrise" label={tr('sunrise', lang)} time={sun.rise} />
        <Sun icon="sunset" label={tr('sunset', lang)} time={sun.set} />
      </View>
      <View>
        <DetailsRow lang={lang} />
        {dayDetails && <View layout={{ paddingTop: 8 }}><PanchangSchedule day={day} lang={lang} /></View>}
      </View>
    </View>
  )
}

function Sun({ icon, label, time }: { icon: IconName; label: string; time: string }) {
  const t = useTheme()
  return (
    <View layout={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View layout={{ width: 28, alignItems: 'center' }}><Icon name={icon} size={24} color={t.iconMuted} /></View>
      <View layout={{ flex: 1 }}>
        <T size="footnote" color={t.secondary} numberOfLines={1}>{label}</T>
        <T weight="medium" color={t.foreground} numberOfLines={1}>{time}</T>
      </View>
    </View>
  )
}
