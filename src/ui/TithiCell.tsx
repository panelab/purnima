/** One day of the Tithi grid: the date, that day's moon and its tithi. */

import { memo, useContext } from 'react'
import { View } from 'nitro-ui-renderer'
import { tithiName } from '../lib/astro'
import { digits, type Lang } from '../lib/i18n'
import { isKeyTithi } from '../lib/lunar'
import type { Cell } from '../lib/month'
import { PAST_FADE, cellGrow, nameWidth } from './DayCell'
import { MoonGlyph } from './MoonGlyph'
import { Pressable } from './Pressable'
import { T, TypeContext } from './T'
import type { Theme } from './theme'

const DATE = { size: 16, line: 28 } as const
const NAME = { size: 11, line: 14 } as const
const MOON = 32

export const TithiCell = memo(function TithiCell({ cell, width, lang, theme: t, today, selected, past, mark, onSelect, onLong }: {
  cell: Cell
  /** The cell in points; it draws a seventh of its row. */
  width: number
  lang: Lang
  theme: Theme
  today: boolean
  selected: boolean
  /** A day before today, drawn faded (Appearance setting). */
  past: boolean
  /** A reminder or one-off routine item that day. */
  mark: boolean
  onSelect: (day: number) => void
  onLong: (day: number) => void
}) {
  const { scale, system } = useContext(TypeContext)
  const k = cellGrow(0, scale, system)
  const size = (pt: number) => (pt * k) / (scale * system)
  const line = (pt: number) => (pt * k) / system
  const round = DATE.line * k
  const name = tithiName(cell.tithi, lang === 'ne')
  const key = isKeyTithi(cell.tithi)
  // Chaturdashi is wider than a phone's cell: it shrinks rather than losing its end.
  const fits = (width - 4) / (NAME.size * k * 0.56)
  const shrink = Math.max(0.76, Math.min(1, ((key ? 0.94 : 1.04) * fits) / nameWidth(name)))
  const red = cell.weekend || cell.holiday
  return (
    <Pressable onPress={() => onSelect(cell.day)} onLongPress={() => onLong(cell.day)} haptic="selection" pressScale={0.95}
      layout={{ width: '14.2857%', alignItems: 'center', gap: 4, paddingVertical: 6 }}>
      <View layout={{ alignSelf: 'stretch', alignItems: 'center', gap: 4 }} style={{ opacity: !cell.inMonth ? 0.35 : past && !selected ? PAST_FADE : 1 }}>
        <View layout={{ width: round, height: round, alignItems: 'center', justifyContent: 'center' }}
          style={{ background: today ? t.primary : selected ? t.foreground : undefined, cornerRadius: round / 2 }}>
          <T size={size(DATE.size)} lineHeight={line(DATE.line)} weight={today || selected ? 'bold' : 'medium'} numberOfLines={1} iosRenderer="core-text" textAlign="center"
            color={today ? t.onPrimary : selected ? t.screen : red ? t.holiday : t.foreground}>{digits(cell.num, lang)}</T>
        </View>
        <MoonGlyph tithi={cell.tithi} size={MOON} dark={t.dark} sphere />
        <T size={size(NAME.size * shrink)} lineHeight={line(NAME.line)} weight={key ? 'bold' : 'regular'} color={key ? t.primaryText : t.secondary}
          numberOfLines={1} textAlign="center" layout={{ alignSelf: 'stretch' }}>{name}</T>
        {mark && <View layout={{ position: 'absolute', top: 2, left: 6, width: 5, height: 5 }} style={{ background: t.primary, cornerRadius: 2.5 }} />}
      </View>
    </Pressable>
  )
})
