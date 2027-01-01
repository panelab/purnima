/**
 * Space with the 3D moon in it, for the welcome. The middle of the moon sits on the top edge, so exactly
 * half of it hangs into view; it sways by itself and a finger spins it. Three layers of stars drift at different depths.
 */

import { useEffect, useLayoutEffect, useRef } from 'react'
import { MoonGlobe } from 'app-moonglobe'
import { AnimationCurve, View, type ViewRef } from 'nitro-ui-renderer'
import { useTheme } from './theme'

/** Star count, size, brightness, and how far the layer drifts. */
const LAYERS = [
  { count: 46, size: 1.4, alpha: 0.4, drift: 6 },
  { count: 22, size: 2.1, alpha: 0.65, drift: 14 },
  { count: 9, size: 3, alpha: 0.95, drift: 26 },
] as const
/** Room beside the screen, so no layer runs out of stars as it moves. */
const SPARE = 60
const DRIFT_SECONDS = 24

/** The same scatter every time: 0 to 1 for a star and an axis. */
function scatter(n: number): number {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}

/** `height` is the room above the words: nothing is drawn under them. `size` is the moon's width. `beside` puts it whole in the middle, for a turned phone with the choices next to it. */
export function Space({ width, height, size, tithi, beside = false }: { width: number; height: number; size: number; tithi: number; beside?: boolean }) {
  const { dark, foreground } = useTheme()
  const drifts = useRef<(ViewRef | null)[]>([])
  const moon = useRef<ViewRef>(null)
  const comet = useRef<ViewRef>(null)
  const top = ((beside ? height : 0) - size) / 2

  // It comes down into place once.
  useLayoutEffect(() => {
    const m = moon.current
    if (m === null) return
    m.opacity = 0
    m.setTranslation(0, -size * 0.22, 0)
    m.setScale(0.94, 0.94, 1)
    m.animate(1.4, AnimationCurve.EaseOut, () => { m.opacity = 1; m.setTranslation(0, 0, 0); m.setScale(1, 1, 1) }).startAnimation(0.1)
  }, [])

  useEffect(() => {
    let side = -1
    const drift = () => {
      side = -side
      LAYERS.forEach((l, i) => {
        const v = drifts.current[i]
        v?.animate(DRIFT_SECONDS, AnimationCurve.EaseInOut, () => v.setTranslation(side * l.drift, side * l.drift * 0.4, 0)).startAnimation()
      })
    }
    drift()
    const id = setInterval(drift, DRIFT_SECONDS * 1000)
    return () => clearInterval(id)
  }, [])

  // A shooting star now and then, behind the moon.
  useEffect(() => {
    let n = 0
    const fly = () => {
      const v = comet.current
      if (v === null) return
      const x = width * (0.35 + 0.6 * scatter(++n * 3.3))
      const y = height * (0.08 + 0.32 * scatter(n * 7.9))
      v.setTranslation(x, y, 0)
      v.opacity = 0.9
      v.animate(0.9, AnimationCurve.EaseOut, () => { v.setTranslation(x - 240, y + 138, 0); v.opacity = 0 }).startAnimation()
    }
    const start = setTimeout(fly, 2600)
    const id = setInterval(fly, 7000)
    return () => { clearTimeout(start); clearInterval(id) }
  }, [width, height])

  return (
    <View layout={{ position: 'absolute', top: 0, left: 0, width, height, overflow: 'hidden' }}>
      {LAYERS.map((l, i) => (
        <View key={l.size} isUserInteractionEnabled={false} layout={{ position: 'absolute', top: 0, left: -SPARE / 2, width: width + SPARE, height }}>
          <View ref={(v) => { drifts.current[i] = v }} layout={{ flex: 1 }}>
            {Array.from({ length: l.count }, (_, s) => (
              <View key={s} layout={{ position: 'absolute', left: scatter(s + i * 100) * (width + SPARE), top: scatter(s + i * 100 + 500) * height * 0.98, width: l.size, height: l.size }}
                style={{ background: !dark ? foreground : s % 7 === 0 ? '#ffe2c0' : s % 5 === 0 ? '#c8d8ff' : '#ffffff', cornerRadius: l.size / 2, opacity: l.alpha * (dark ? 1 : 0.35) * (0.5 + 0.5 * scatter(s + i * 100 + 900)) }} />
            ))}
          </View>
        </View>
      ))}
      <View ref={comet} isUserInteractionEnabled={false} layout={{ position: 'absolute', top: 0, left: 0, width: 90, height: 1.5 }}
        style={{ opacity: 0, rotate: -30, background: { type: 'linear-gradient', colors: dark ? ['#ffffff', '#ffffff00'] : [`${foreground}80`, `${foreground}00`], start: { x: 0, y: 0 }, end: { x: 1, y: 0 } } }} />
      <View ref={moon} layout={{ position: 'absolute', top, left: (width - size) / 2, width: size, height: size }}>
        <MoonGlobe tithi={tithi} ambient layout={{ width: size, height: size }} />
      </View>
    </View>
  )
}
