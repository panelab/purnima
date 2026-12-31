/** The day drawn as one bar from sunrise to the next sunrise, shared by the tithi and the panchang. */

import { useEffect, useState } from 'react'
import { View } from 'nitro-ui-renderer'
import { hourLabel, shareOf, type Stretch, type TithiDay } from '../lib/dayTimeline'
import type { Lang } from '../lib/i18n'
import { Icon } from './Icon'
import { T } from './T'
import { useTheme } from './theme'

const pct = (share: number) => `${share * 100}%` as `${number}%`

/** The time now, once a minute while `rise` to `end` is running; any other day has no timer. */
export function useNow(rise: number, end: number): number {
  const [now, setNow] = useState(() => Date.now())
  const live = now >= rise && now < end
  useEffect(() => {
    setNow(Date.now())
    if (!live) return
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [live, rise, end])
  return now
}

/** The narrowest stretch, as a share of the bar, that still has room for a name. */
const NAMED = 0.3

/** Stretches side by side with a line at the present. A tall bar has their names in it. */
export function DayBar({ stretches, rise, nextRise, now, name }: {
  stretches: readonly Stretch[]
  rise: number
  nextRise: number
  now: number
  name?: (index: number) => string
}) {
  const t = useTheme()
  const live = now >= rise && now < nextRise
  // On another day the one at sunrise is the day's own.
  const at = live ? stretches.findIndex((s) => now >= s.start && now < s.end) : 0
  const height = name === undefined ? 10 : 36
  return (
    <View layout={{ height }}>
      {stretches.map((s, i) => {
        const on = i === at
        return (
          <View key={s.start} layout={{ position: 'absolute', top: 0, bottom: 0, left: pct(s.left), width: pct(s.width), paddingRight: i < stretches.length - 1 ? 2 : 0 }}>
            <View layout={{ flex: 1, justifyContent: 'center', paddingHorizontal: name === undefined ? 0 : 10, overflow: 'hidden' }} style={{ background: on ? t.primary : t.selected, cornerRadius: name === undefined ? 3 : 8 }}>
              {name !== undefined && s.width >= NAMED && (
                <T size="footnote" weight="semibold" maxScale={1.2} color={on ? t.onPrimary : t.secondary} numberOfLines={1} ellipsizeMode="tail">{name(s.index)}</T>
              )}
            </View>
          </View>
        )
      })}
      {live && (
        <View isUserInteractionEnabled={false} layout={{ position: 'absolute', top: -4, bottom: -4, left: pct(shareOf(now, rise, nextRise)), width: 3, marginLeft: -1.5 }} style={{ background: t.foreground, cornerRadius: 1.5 }} />
      )}
    </View>
  )
}

/** Sunrise, noon, 6 PM, midnight and the next sunrise under the bar. */
export function DayAxis({ ticks, lang }: { ticks: TithiDay['ticks']; lang: Lang }) {
  const t = useTheme()
  return (
    <View layout={{ height: 20 }}>
      <View layout={{ position: 'absolute', left: 0, top: 2 }}><Icon name="sunrise" size={16} color={t.iconMuted} /></View>
      {ticks.map((x) => (
        <View key={x.hour} layout={{ position: 'absolute', top: 0, left: pct(x.left), width: 80, marginLeft: -40 }}>
          <T size="micro" maxScale={1.15} color={t.secondary} textAlign="center" numberOfLines={1}>{hourLabel(x.hour, lang)}</T>
        </View>
      ))}
      <View layout={{ position: 'absolute', right: 0, top: 2 }}><Icon name="sunrise" size={16} color={t.iconMuted} /></View>
    </View>
  )
}
