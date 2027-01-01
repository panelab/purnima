import { useContext } from 'react'
import { Image, View } from 'nitro-ui-renderer'
import { tithiIllumination } from '../lib/lunar'
import { MOON_FULL, MOON_PHASES, MOON_SHADES } from './moonImages'
import { SheetSettled } from './Sheet'
import { DARK, LIGHT } from './theme'

/**
 * A dark disc, a lit semicircle and the projected ellipse of the terminator, in theme colours only:
 * the lit side is the theme's lightest ink, the night side its darkest. Compressing a circle
 * horizontally adds light for a gibbous moon and covers light for a crescent. `sphere` draws
 * the real moon instead: a photo-lit disc and that tithi's shadow mask on top. No child is clipped.
 */
export function MoonGlyph({ tithi, size, dark, sphere = false }: {
  tithi: number
  size: number
  dark: boolean
  sphere?: boolean
}) {
  // Android leaves an image unpainted that first loads while its sheet slides in; see Icon.
  const settled = useContext(SheetSettled)
  if (sphere) {
    const phase = ((tithi % 30) + 30) % 30
    // The finished 96 px phase up to here: a month of full-size moons is some 28 MB decoded.
    if (size <= 36) return <Image key={settled} image={MOON_PHASES[phase]!} resizeMode="contain" layout={{ width: size, height: size }} />
    return (
      <View key={settled} layout={{ width: size, height: size }}>
        <Image image={MOON_FULL} resizeMode="contain" layout={{ position: 'absolute', left: 0, top: 0, width: size, height: size }} />
        <Image image={MOON_SHADES[phase]!} resizeMode="contain" layout={{ position: 'absolute', left: 0, top: 0, width: size, height: size }} />
      </View>
    )
  }
  const t = dark ? DARK : LIGHT
  const light = dark ? t.foreground : t.card
  const shadow = dark ? t.selected : t.foreground
  const diameter = size - 2
  const radius = diameter / 2
  const waxing = tithi < 15
  const fraction = tithiIllumination(tithi)
  const fill = fraction > 0.5 ? light : shadow
  return (
    <View
      layout={{ width: size, height: size, borderWidth: 1 }}
      style={{ background: shadow, cornerRadius: size / 2, borderColor: dark ? t.border : t.foreground }}
    >
      <View
        layout={{ width: radius, height: diameter, alignSelf: waxing ? 'flex-end' : 'flex-start' }}
        style={{
          background: fraction === 0 ? shadow : light,
          cornerRadius: radius,
          maskedCorners: waxing ? ['topRight', 'bottomRight'] : ['topLeft', 'bottomLeft'],
        }}
      />
      <View
        layout={{ width: diameter, height: diameter, marginTop: -diameter }}
        style={{ cornerRadius: radius, scaleX: Math.abs(2 * fraction - 1), background: fill }}
      />
    </View>
  )
}
