/**
 * The first open: one page. Half the moon hangs over the top, and under it are the language, the main
 * calendar and holiday alerts, each already set. App.tsx shows this until `onboarded`, then fades it over the app.
 */

import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { setBarIcons } from 'app-systembars'
import { AnimationCurve, View, useSafeAreaInsets, type ViewRef } from 'nitro-ui-renderer'
import { tr } from '../lib/i18n'
import { applyHolidayAlerts } from '../state/holidayAlerts'
import { requestNotifications, useAlarmHealth } from '../state/reminders'
import { updateSettings, useSettings } from '../state/settings'
import { skipLaunchEffect } from '../ui/Effects'
import { Pressable } from '../ui/Pressable'
import { Space } from '../ui/Space'
import { Toggle } from '../ui/components'
import { T } from '../ui/T'
import { useTheme } from '../ui/theme'

/** A night sky when the app is dark, a daytime one in the theme's own colours when it is light. */
function useSky() {
  const t = useTheme()
  return t.dark
    ? { dark: true, sky: '#08080a', ink: '#f4f4f2', soft: '#a3a3a8', card: '#161619', track: '#2a2a2f', rule: '#ffffff12', off: '#2a2a2f', dot: '#a3a3a8' }
    : { dark: false, sky: t.screen, ink: t.foreground, soft: t.secondary, card: t.groupedCard, track: t.selected, rule: t.separator, off: t.toggleOff, dot: '#ffffff' }
}
const GAP = 16
/** Nearly full, so the whole rim shows and the half reads as a clean half. */
const TITHI = 14

export function Onboarding({ leaving, onGone }: { leaving: boolean; onGone: () => void }) {
  const { lang, primary, holidayAlerts } = useSettings()
  const insets = useSafeAreaInsets()
  const c = useSky()
  const health = useAlarmHealth()
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const root = useRef<ViewRef>(null)
  const panel = useRef<ViewRef>(null)

  useEffect(() => {
    const read = () => {
      const f = root.current?.getFrame()
      if (f !== undefined && f.width > 0) setSize((s) => (s !== null && s.w === f.width && s.h === f.height ? s : { w: f.width, h: f.height }))
    }
    read()
    const id = setTimeout(read, 300)
    return () => clearTimeout(id)
  }, [insets])

  useLayoutEffect(() => {
    setBarIcons(c.dark ? 'light' : 'dark')
  }, [c.dark])

  const start = () => {
    if (leaving) return
    skipLaunchEffect()
    updateSettings({ onboarded: true })
    applyHolidayAlerts()
    if (holidayAlerts !== 'off' && !health.notifications) void requestNotifications()
  }

  const alerts = holidayAlerts !== 'off'
  const ready = size !== null
  useLayoutEffect(() => {
    const v = panel.current
    if (!ready || v === null) return
    v.opacity = 0
    v.setTranslation(0, 24, 0)
    v.animate(0.6, AnimationCurve.EaseOut, () => { v.opacity = 1; v.setTranslation(0, 0, 0) }).startAnimation(0.35)
  }, [ready])

  useEffect(() => {
    if (!leaving) return
    root.current?.animate(0.5, AnimationCurve.EaseInOut, () => { if (root.current !== null) root.current.opacity = 0 }).startAnimation(0.1)
    const id = setTimeout(onGone, 650)
    return () => clearTimeout(id)
  }, [leaving])

  const { w, h } = size ?? { w: 0, h: 0 }
  const wide = w > h
  const short = h < 700
  const row = short ? 54 : 62
  const go = short ? 50 : 56
  const foot = insets.bottom + (short ? 12 : 24)
  /** The card and the button, with the gaps around them. What is left under the moon belongs to the title. */
  const controls = row * 3 + go + GAP * 2 + foot
  const title = short ? 84 : 96
  const moon = wide ? Math.min(w / 2, h) * 0.86 : Math.min(w * 0.94, (h - controls - title) * 2)
  const sky = wide ? h : moon / 2 + Math.max(0, h - moon / 2 - controls - title) / 2

  return (
    <View ref={root} isUserInteractionEnabled={!leaving}
      layout={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }} style={{ background: c.sky }}>
      {size !== null && (
        <>
          <Space width={wide ? w / 2 : w} height={sky} size={moon} tithi={TITHI} beside={wide} />
          {/* Keeps the clock and battery readable over the moon. */}
          <View isUserInteractionEnabled={false} layout={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top * 1.8 }}
            style={{ background: { type: 'linear-gradient', colors: [`${c.sky}cc`, `${c.sky}99`, `${c.sky}00`], start: { x: 0, y: 0 }, end: { x: 0, y: 1 } } }} />
          <View ref={panel} layout={{ position: 'absolute', top: wide ? insets.top : moon / 2, left: wide ? w / 2 : 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingBottom: foot, gap: GAP }}>
            <View layout={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <T size={short ? 27 : 32} weight="bold" maxScale={1.1} color={c.ink} numberOfLines={1}>{tr('introWelcome', lang)}</T>
              <T maxScale={1.1} color={c.soft} numberOfLines={1}>{tr('introHint', lang)}</T>
            </View>
            <View style={{ background: c.card, cornerRadius: 26 }}>
              <Line label={tr('language', lang)} height={row}>
                <Pick value={lang} options={[['ne', 'नेपाली'], ['en', 'English']]} onPick={(v) => updateSettings({ lang: v })} />
              </Line>
              <Rule />
              <Line label={tr('primaryCalendar', lang)} height={row}>
                <Pick value={primary} options={lang === 'ne' ? [['bs', 'वि.सं.'], ['ad', 'ई.सं.']] : [['bs', 'BS'], ['ad', 'AD']]} onPick={(v) => updateSettings({ primary: v })} />
              </Line>
              <Rule />
              <Pressable onPress={() => updateSettings({ holidayAlerts: alerts ? 'off' : 'holidays' })} haptic="selection" pressScale={0.985}>
                <Line label={tr('holidayAlertsTitle', lang)} height={row}>
                  <Toggle value={alerts} on={c.ink} off={c.off} dot={alerts ? c.sky : c.dot} />
                </Line>
              </Pressable>
            </View>
            <Pressable onPress={start} haptic="light" pressScale={0.97}
              layout={{ alignItems: 'center', justifyContent: 'center', height: go }} style={{ background: c.ink, cornerRadius: go / 2 }}>
              <T weight="bold" maxScale={1.15} color={c.sky} numberOfLines={1}>{tr('introStart', lang)}</T>
            </Pressable>
          </View>
        </>
      )}
    </View>
  )
}

/** A setting on the card: its name on the left, its control on the right. */
function Line({ label, height, children }: { label: string; height: number; children: ReactNode }) {
  const c = useSky()
  return (
    <View layout={{ flexDirection: 'row', alignItems: 'center', height, paddingLeft: 18, paddingRight: 11, gap: 12 }}>
      <T weight="medium" maxScale={1.15} color={c.ink} numberOfLines={1} layout={{ flex: 1 }}>{label}</T>
      {children}
    </View>
  )
}

function Rule() {
  const c = useSky()
  return <View layout={{ height: 1, marginHorizontal: 18 }} style={{ background: c.rule }} />
}

/** Two ways to have it. The one in use is filled with the page's ink. */
function Pick<V extends string>({ value, options, onPick }: { value: V; options: readonly (readonly [V, string])[]; onPick: (v: V) => void }) {
  const c = useSky()
  return (
    <View layout={{ flexDirection: 'row', padding: 3, flexShrink: 0 }} style={{ background: c.track, cornerRadius: 21 }}>
      {options.map(([v, name]) => {
        const on = v === value
        return (
          <Pressable key={v} onPress={() => { if (!on) onPick(v) }} haptic="selection" pressScale={0.95}
            layout={{ minWidth: 62, height: 36, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 }} style={{ background: on ? c.ink : undefined, cornerRadius: 18 }}>
            <T size="sm" weight="semibold" maxScale={1.1} color={on ? c.sky : c.soft} numberOfLines={1}>{name}</T>
          </Pressable>
        )
      })}
    </View>
  )
}
