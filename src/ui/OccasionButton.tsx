import { useLayoutEffect, useRef } from 'react'
import { View, type ViewRef } from 'nitro-ui-renderer'
import type { Lang } from '../lib/i18n'
import type { Occasion } from '../lib/occasions'
import { IconButton } from './components'
import { openSurprise, playEffect } from './Effects'
import { haptic } from './feedback'
import { SPRING } from './motion'
import { useTheme } from './theme'
import { dismissToast, showToast } from './toast'

/** Taps in a row that find the hidden gift, and how close together they have to be. */
const TAPS = 5
const CLOSE_MS = 900
/** An effect runs about this long; taps meanwhile only shake the icon, so it is never drawn twice at once. */
const PLAYING_MS = 5000

/**
 * The occasion's own button. One tap plays its effect and says its greeting. Five quick taps are the
 * easter egg: a gift drops in, and opening it bursts over the app.
 */
export function OccasionButton({ occasion, lang }: { occasion: Occasion; lang: Lang }) {
  const t = useTheme()
  const wrap = useRef<ViewRef>(null)
  const taps = useRef({ count: 0, last: 0, played: 0 })
  useLayoutEffect(() => { taps.current = { count: 0, last: 0, played: 0 } }, [occasion.id])
  const tap = () => {
    const now = Date.now()
    const s = taps.current
    s.count = now - s.last < CLOSE_MS ? s.count + 1 : 1
    s.last = now
    if (s.count >= TAPS) {
      s.count = 0
      s.played = now
      haptic('success')
      // The first tap's greeting would lie over the gift.
      dismissToast()
      openSurprise(occasion, lang)
      return
    }
    haptic('light')
    const v = wrap.current
    if (v !== null) {
      // Each tap tips it further, so a curious finger feels there is more to come.
      v.setRotation((s.count % 2 === 0 ? -1 : 1) * 8 * s.count)
      v.animateSpring(SPRING.bouncy[0], SPRING.bouncy[1], () => v.setRotation(0)).startAnimation()
    }
    if (now - s.played < PLAYING_MS) return
    s.played = now
    playEffect(occasion, lang)
    showToast(occasion.greeting[lang])
  }
  return (
    <View ref={wrap}>
      <IconButton icon={occasion.icon} size={44} haptic={false} color={t.primaryText} onPress={tap} />
    </View>
  )
}
