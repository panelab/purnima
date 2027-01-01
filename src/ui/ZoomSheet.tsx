/**
 * The month's tiles drawn for one zoom. All three zooms stay on the page, one over another, so a pinch only
 * moves and fades finished sheets (gridZoom.ts) and never lays out a tile. The one in use follows every
 * change at once. The hidden two catch up a week at a time once things are quiet, or at once if a pinch gets there first.
 */

import { memo, useEffect, useReducer, useRef } from 'react'
import { View } from 'nitro-ui-renderer'
import type { Lang } from '../lib/i18n'
import type { MonthModel } from '../lib/month'
import { DayCell, type CellDeco, type Zoom } from './DayCell'
import { EDGE, type GridZoom } from './gridZoom'
import type { Theme } from './theme'

/** What the month shows, the same for every zoom. */
export interface MonthLook {
  readonly model: MonthModel
  readonly decos: readonly CellDeco[]
  readonly other: boolean
  readonly lang: Lang
  readonly theme: Theme
  readonly today: number
  /** No day while I mark days. */
  readonly selected: number | null
  readonly fadePast: boolean
  /** While marking: the mark's colour, and per cell -1 or which neighbours carry it too. */
  readonly mark: { readonly color: string; readonly joined: readonly number[] } | null
  readonly onSelect: (day: number) => void
  readonly onLong?: (day: number) => void
}

export interface Tile { readonly width: number; readonly height: number; readonly look: Zoom; readonly grow: number }

/** A quiet moment after a month turn or a tap before the hidden sheets follow. */
const QUIET_MS = 1000
/** Between two weeks of a hidden sheet, so each fits in a frame of its own. */
const STEP_MS = 32

interface Drawn { readonly month: MonthLook; readonly tile: Tile }

export const ZoomSheet = memo(function ZoomSheet({ level, active, month, tile, grid }: {
  level: Zoom
  active: boolean
  month: MonthLook
  tile: Tile
  grid: GridZoom
}) {
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const weeks = month.model.cells.length / 7
  const want = useRef<Drawn>({ month, tile })
  if (want.current.month !== month || want.current.tile !== tile) want.current = { month, tile }
  const drawn = useRef<(Drawn | undefined)[]>([])
  if (active) drawn.current = Array.from({ length: weeks }, () => want.current)

  useEffect(() => {
    const stale = () => {
      for (let w = 0; w < weeks; w++) if (drawn.current[w] !== want.current) return w
      return -1
    }
    grid.flush[level] = () => {
      if (stale() < 0) return
      drawn.current = Array.from({ length: weeks }, () => want.current)
      redraw()
    }
    if (active) return
    let id: ReturnType<typeof setTimeout>
    const step = () => {
      const w = stale()
      if (w < 0) return
      if (grid.pinching) {
        id = setTimeout(step, QUIET_MS)
        return
      }
      const next = drawn.current.slice(0, weeks)
      next[w] = want.current
      drawn.current = next
      redraw()
      id = setTimeout(step, STEP_MS)
    }
    id = setTimeout(step, QUIET_MS * (level === 1 ? 1 : 1.5))
    return () => clearTimeout(id)
  }, [active, month, tile, weeks, level, grid])

  return (
    <View ref={(v) => { grid.sheets[level] = v }} isUserInteractionEnabled={active}
      layout={{ position: 'absolute', top: 0, left: EDGE, width: tile.width * 7, height: tile.height * weeks }}>
      {Array.from({ length: weeks }, (_, w) => {
        const d = drawn.current[w]
        return d === undefined ? <View key={w} layout={{ height: tile.height }} /> : <Week key={w} week={w} month={d.month} tile={d.tile} />
      })}
    </View>
  )
})

const Week = memo(function Week({ week, month: m, tile }: { week: number; month: MonthLook; tile: Tile }) {
  return (
    <View layout={{ flexDirection: 'row', height: tile.height }}>
      {m.model.cells.slice(week * 7, week * 7 + 7).map((c, n) => {
        const i = week * 7 + n
        const joined = m.mark?.joined[i] ?? -1
        return (
          <DayCell
            key={n}
            cell={c}
            deco={m.decos[i]!}
            other={m.other}
            zoom={tile.look}
            grow={tile.grow}
            width={tile.width}
            height={tile.height}
            lang={m.lang}
            theme={m.theme}
            today={c.day === m.today}
            selected={c.day === m.selected}
            marked={joined >= 0 ? m.mark!.color : undefined}
            joined={Math.max(0, joined)}
            past={m.fadePast && c.day < m.today}
            onSelect={m.onSelect}
            onLong={m.onLong}
          />
        )
      })}
    </View>
  )
})
