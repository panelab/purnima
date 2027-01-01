import { useNavigation } from 'nitro-ui-navigation'
import { View } from 'nitro-ui-renderer'
import { once } from '../lib/once'
import type { RootNav } from '../screens/routes'
import { tr, type Lang, type StringKey } from '../lib/i18n'
import { updateSettings, useSettings, type CalView } from '../state/settings'
import { IconButton, Row, Segmented } from './components'
import { haptic } from './feedback'
import { Icon, type IconName } from './Icon'
import { Pressable } from './Pressable'
import { dismissSheet, presentSheet } from './Sheet'
import { T } from './T'
import { useTheme } from './theme'

export const VIEWS: readonly { value: CalView; icon: IconName; label: StringKey; hint: StringKey }[] = [
  { value: 'grid', icon: 'layout-grid', label: 'viewGrid', hint: 'viewGridHint' },
  { value: 'day', icon: 'calendar-event', label: 'viewDay', hint: 'viewDayHint' },
  { value: 'minimal', icon: 'calendar', label: 'viewMinimal', hint: 'viewMinimalHint' },
  { value: 'timeline', icon: 'layout-list', label: 'viewTimeline', hint: 'viewTimelineHint' },
  { value: 'lunar', icon: 'moon-stars', label: 'viewLunar', hint: 'viewLunarHint' },
  { value: 'tithiGrid', icon: 'moon', label: 'viewTithiGrid', hint: 'viewTithiGridHint' },
]

/** The header button for the calendar's mode: it shows the current mode and opens the choice of all of them. A long press goes straight to the next one. */
export function ViewButton({ view, lang }: { view: CalView; lang: Lang }) {
  const at = VIEWS.findIndex((v) => v.value === view)
  return (
    <IconButton icon={VIEWS[at]?.icon ?? 'layout-grid'} size={44} onLongPress={() => updateSettings({ calView: VIEWS[(at + 1) % VIEWS.length]!.value })} onPress={() => {
      haptic('light')
      openViewSheet(lang)
    }} />
  )
}

/** `main` adds the choice between Bikram Sambat and Gregorian, for Settings. */
export function openViewSheet(lang: Lang, main = false) {
  presentSheet(<ViewSheet lang={lang} main={main} />)
}

function ViewSheet({ lang, main }: { lang: Lang; main: boolean }) {
  const t = useTheme()
  const nav = useNavigation<RootNav>()
  const { calView: current, primary } = useSettings()
  const shown = VIEWS.find((v) => v.value === current) ?? VIEWS[0]!
  return (
    <View layout={{ paddingHorizontal: 16, gap: 16 }}>
      <View layout={{ paddingHorizontal: 4, gap: 2 }}>
        <T size="headline" weight="bold">{tr('calendarView', lang)}</T>
        <T size="sm" color={t.secondary}>{tr(shown.hint, lang)}</T>
      </View>
      {/* Three to a row; the half gaps on each tile add up to one between tiles and none at the sides. */}
      <View layout={{ flexDirection: 'row', flexWrap: 'wrap', margin: -GAP / 2 }}>
        {VIEWS.map((v) => {
          const on = v.value === current
          return (
            <View key={v.value} layout={{ width: '33.3333%', padding: GAP / 2 }}>
              <Pressable
                onPress={() => dismissSheet(() => updateSettings({ calView: v.value }))}
                haptic="selection"
                pressScale={0.95}
                layout={{ minHeight: 92, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 4, paddingVertical: 12, borderWidth: 2 }}
                style={{ background: on ? t.primarySoft : t.groupedCard, borderColor: on ? t.primary : t.groupedCard, cornerRadius: 16 }}
              >
                <Icon name={v.icon} size={28} color={on ? t.primaryText : t.icon} />
                <T size="sm" maxScale={1.3} weight={on ? 'bold' : 'medium'} color={on ? t.primaryText : t.foreground} textAlign="center" numberOfLines={1}>{tr(v.label, lang)}</T>
              </Pressable>
            </View>
          )
        })}
      </View>
      {(current === 'grid' || current === 'timeline') && (
        <View style={{ background: t.groupedCard, cornerRadius: 16 }} layout={{ overflow: 'hidden' }}>
          <Row
            label={tr(current === 'grid' ? 'customizeGrid' : 'customizeTimeline', lang)}
            chevron
            onPress={() => {
              haptic('selection')
              dismissSheet(() => once(() => nav.push('SettingsPage', { page: current === 'grid' ? 'dayCells' : 'timeline' })))
            }}
          />
        </View>
      )}
      {main && (
        <View layout={{ gap: 8 }}>
          <T size="footnote" weight="medium" color={t.secondary} layout={{ paddingHorizontal: 4 }}>{tr('primaryCalendar', lang)}</T>
          <Segmented options={[{ value: 'bs', label: tr('calBs', lang) }, { value: 'ad', label: tr('calAd', lang) }] as const} value={primary} onChange={(v) => updateSettings({ primary: v })} />
        </View>
      )}
    </View>
  )
}

/** Between the view tiles. */
const GAP = 12
