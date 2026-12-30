import { nationalDay, patroEnds, patroTithi } from '../lib/national'
import { presentSheet } from '../ui/Sheet'
import { nepalClock } from '../lib/panchangTimes'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { List, ListDataSource, View, type ListItem, type ListRenderers } from 'nitro-ui-renderer'
import { patroDate } from '../lib/tithiRepeat'
import { tithiName } from '../lib/astro'
import { PanchangSchedule } from '../ui/PanchangSchedule'
import { festivalIcon } from '../lib/festivalIcons'
import { formatTime } from '../lib/format'
import { WEEKDAYS_SHORT, digits, tr, type Lang } from '../lib/i18n'
import { adLabel, bsLabel, weekdayName } from '../lib/format'
import {
  anomalySummary, buildLunarMonth, lunarCopy, lunarMonthLabel, pakshaSpanLabel, shortOtherDate,
  pakshaLabel,
} from '../lib/lunar'
import type { Festival } from '../lib/festivals'
import type { MonthModel } from '../lib/month'
import type { AgendaItem } from '../state/agenda'
import { orgProfile } from '../state/sync'
import { useTabReselect } from '../state/tabs'
import { Icon, type IconName } from '../ui/Icon'
import { EventMark } from '../ui/EventMark'
import { explain } from '../ui/ExplainSheet'
import { MoonGlobe } from 'app-moonglobe'
import { MoonGlyph } from '../ui/MoonGlyph'
import { Pressable } from '../ui/Pressable'
import { T } from '../ui/T'
import { DARK, LIGHT, RADIUS, useTheme, type Theme } from '../ui/theme'
import type { Landing } from './Timeline'

type FilterMode = 'all' | 'key'

interface Row {
  readonly dark: boolean
  readonly sig: string
}

type Rows = {
  hero: Row & {
    day: number
    lang: Lang
    tithi: number
    today: boolean
    label: string
    date: string
    other: string
    title: string
    paksha: string
    primary: 'bs' | 'ad'
    observances: string
    riseLabel: string
    setLabel: string
    rise: string
    set: string
  }
  filter: Row & {
    mode: FilterMode
    allLabel: string
    keyLabel: string
  }
  paksha: Row & {
    title: string
    month: string
    span: string
    endsLabel: string
  }
  day: Row & {
    day: number
    num: string
    end: string
    tomorrow: string
    wd: string
    tithi: number
    highlight: boolean
    title: string
    sub: string
    red: boolean
    today: boolean
    selected: boolean
    anomaly: boolean
    /** Nothing follows on this day, so the row closes its own card. */
    alone: boolean
  }
  detail: Row & {
    day: number
    id?: string
    routine?: boolean
    f?: Festival
    text: string
    /** Holiday tag, organisation and note, on their own line. */
    sub?: string
    icon: IconName
    holiday: boolean
    today: boolean
    selected: boolean
    last: boolean
  }
  empty: Row & { text: string }
}

export interface LunarViewProps {
  model: MonthModel
  today: number
  selected: number
  land: Landing | null
  lang: Lang
  primary: 'bs' | 'ad'
  weekend: number
  agendaDays: ReadonlyMap<number, readonly AgendaItem[]>
  /** Changes when reminders, routines or synced calendars change. */
  dataKey: string
  onPick: (day: number) => void
  onOpen: (id: string, routine: boolean) => void
  onLong?: (day: number) => void
  onMoon?: (tithi: number) => void
}

/** Row callbacks for recycled List cells, refreshed by the mounted view. */
const actions = {
  pick: (_day: number) => {},
  open: (_id: string, _routine: boolean) => {},
  setFilter: (_mode: FilterMode) => {},
  explain: (_tithi: number, _note: string, _day: number) => {},
  festival: (_f: Festival) => {},
  long: (_day: number) => {},
  moon: (_tithi: number) => {},
}

const renderers: ListRenderers<Rows> = {
  hero: ({ item }) => <HeroRow {...item.data} />,
  filter: ({ item }) => <FilterRow {...item.data} />,
  paksha: ({ item }) => <PakshaRow {...item.data} />,
  day: ({ item }) => <DayRow {...item.data} />,
  detail: ({ item }) => <DetailRow {...item.data} />,
  empty: ({ item }) => <EmptyRow {...item.data} />,
}

function createSource() {
  return new ListDataSource<Rows>({
    isContentEqualByType: {
      hero: (a, b) => a.data.sig === b.data.sig,
      filter: (a, b) => a.data.sig === b.data.sig,
      paksha: (a, b) => a.data.sig === b.data.sig,
      day: (a, b) => a.data.sig === b.data.sig,
      detail: (a, b) => a.data.sig === b.data.sig,
      empty: (a, b) => a.data.sig === b.data.sig,
    },
  })
}

export function LunarView({
  model, today, selected, land, lang, primary, weekend, agendaDays, dataKey, onPick, onOpen, onLong, onMoon,
}: LunarViewProps) {
  const t = useTheme()
  const [filter, setFilter] = useState<FilterMode>('all')
  actions.pick = day => {
    onPick(day)
    presentSheet(<DayPanchang day={day} primary={primary} lang={lang} />)
  }
  actions.open = onOpen
  actions.setFilter = setFilter
  actions.long = onLong ?? (() => {})
  actions.moon = onMoon ?? (() => {})
  actions.explain = (tithi, note) => explain({ kind: 'tithi', tithi, note }, lang)
  actions.festival = (f) => explain({ kind: 'festival', f }, lang)

  const lunar = useMemo(
    () => buildLunarMonth(model, today, selected, lang, primary, weekend, agendaDays, dataKey),
    [model, today, selected, lang, primary, weekend, agendaDays, dataKey],
  )
  const items = useMemo(() => {
    const dark = t.dark
    // The month, not its data version: after a sync only rows whose content changed bind again.
    const base = `${model.id}|${lang}|${primary}|${dark}`
    const out: ListItem<Rows>[] = []
    const f = lunar.focus
    const calendar = tr(primary === 'bs' ? 'bsShort' : 'adShort', lang)
    const label = f.isToday ? `${tr('today', lang)} · ${weekdayName(f.day, lang)}` : weekdayName(f.day, lang)
    const date = primary === 'bs' ? bsLabel(f.day, lang, true) : adLabel(f.day, lang, true)
    const other = primary === 'bs' ? adLabel(f.day, lang, true) : bsLabel(f.day, lang, true)
    const printed = patroDate(f.day, lang)
    const paksha = `${printed.lunar} ${printed.paksha} · ${digits(f.step, lang)}/${digits(15, lang)}`
    const rise = nepalClock(f.sunriseMs, lang).label
    const set = nepalClock(f.sunsetMs, lang).label
    const observances = model.cells.find(c => c.day === f.day)?.events
      .filter(e => e.source === undefined || e.source === 'core')
      .map(e => lang === 'ne' ? e.ne : e.en).join(' / ') ?? ''
    out.push({
      type: 'hero',
      key: 'hero',
      data: {
        day: f.day, tithi: f.tithi, today: f.isToday, label, date, other,
        title: tithiName(f.tithi, lang === 'ne'),
        observances, paksha, primary, rise, set, dark, lang,
        riseLabel: tr('sunrise', lang), setLabel: tr('sunset', lang),
        sig: `${base}|${f.day}|${label}|${f.tithi}|${date}|${other}|${paksha}|${observances}|${rise}|${set}`,
      },
    })

    const allLabel = lunarCopy('allDays', lang)
    const keyLabel = lunarCopy('keyDays', lang)
    out.push({
      type: 'filter',
      key: 'filter',
      data: {
        mode: filter,
        allLabel,
        keyLabel,
        dark: t.dark,
        sig: `${base}|${filter}|${allLabel}|${keyLabel}`,
      },
    })

    for (const g of lunar.groups) {
      const visible = filter === 'all' ? g.days : g.days.filter((d) => d.isKey)
      if (visible.length === 0) continue

      const title = pakshaLabel(g.shukla, lang)
      const month = lunarMonthLabel(g.lunarMonth, g.adhik, lang)
      const span = `${pakshaSpanLabel(g.firstDay, g.lastDay, primary, lang)} ${calendar}`
      out.push({
        type: 'paksha',
        key: `p:${g.key}`,
        data: { title, month, span, endsLabel: lang === 'ne' ? 'तिथि समाप्ति' : 'Tithi ends', dark, sig: `${base}|${title}|${month}|${span}` },
      })

      for (const d of visible) {
        const day = d.day
        const boundary = patroEnds(day)[0]
        const end = boundary === undefined ? undefined : nepalClock(boundary, lang)
        const isToday = day === today
        const isSel = day === selected
        const alone = d.festivals.length === 0 && d.agenda.length === 0
        const red = d.weekend || d.holiday
        const name = tithiName(d.tithi, lang === 'ne')
        const title = isToday ? `${name} · ${tr('today', lang)}` : name
        const sub = [shortOtherDate(day, primary, lang), d.worked ? tr('workingDay', lang) : '', anomalySummary(d, lang)].filter(Boolean).join(' · ')
        out.push({
          type: 'day',
          key: `d:${day}`,
          data: {
            day, end: end?.label ?? (lang === 'ne' ? 'अहोरात्र' : 'All day'),
            tomorrow: end && end.day > day ? (lang === 'ne' ? 'भोलिपल्ट' : 'Next day') : '',
            num: digits(d.num, lang), wd: WEEKDAYS_SHORT[lang][d.weekdayIndex]!,
            tithi: d.tithi, highlight: d.badge !== 'normal', title, sub, red,
            today: isToday, selected: isSel, anomaly: d.anomaly !== 'none', alone, dark,
            sig: `${base}|${d.num}|${d.tithi}|${d.badge}|${isToday}|${isSel}|${red}|${alone}|${sub}`,
          },
        })

        d.festivals.forEach((ev, i) => {
          const org = ev.source !== undefined && ev.source !== 'core' ? orgProfile(ev.source)?.name : undefined
          const name = lang === 'ne' ? ev.ne : ev.en
          const sub = [ev.holiday ? tr('holiday', lang) : '', org, ev.note].filter(Boolean).join(' · ')
          const icon = festivalIcon(ev)
          const last = i === d.festivals.length - 1 && d.agenda.length === 0
          out.push({
            type: 'detail',
            key: `e:${day}:${ev.source ?? 'local'}:${ev.id ?? i}`,
            data: {
              day, f: ev, text: name, sub, icon, holiday: ev.holiday, today: isToday, selected: isSel, last, dark,
              sig: `${base}|${ev.source ?? ''}|${name}|${sub}|${icon}|${ev.holiday}|${isToday}|${isSel}|${last}`,
            },
          })
        })

        d.agenda.forEach((ag, i) => {
          const text = ag.timed ? `${formatTime(ag.at, lang)} · ${ag.title}` : ag.title
          const routine = ag.kind === 'routine'
          const last = i === d.agenda.length - 1
          out.push({
            type: 'detail',
            key: `i:${day}:${ag.kind}:${ag.id}`,
            data: {
              day, id: ag.id, text, routine, icon: routine ? 'circle-check' : 'bell',
              holiday: false, today: isToday, selected: isSel, last, dark, sig: `${base}|${text}|${isToday}|${isSel}|${last}`,
            },
          })
        })
      }
    }

    if (filter === 'key' && lunar.keyCount === 0) {
      const emptyText = lunarCopy('noKeyDays', lang)
      out.push({
        type: 'empty',
        key: 'empty',
        data: { text: emptyText, dark: t.dark, sig: `${base}|${emptyText}` },
      })
    }

    return out
  }, [model.key, lunar, today, selected, lang, primary, filter, t.dark])

  const [source] = useState(() => {
    const s = createSource()
    s.replaceData(items)
    return s
  })
  const firstSync = useRef(true)
  useLayoutEffect(() => {
    if (firstSync.current) {
      firstSync.current = false
      return
    }
    source.replaceData(items)
  }, [source, items])

  // Another month, a jump, Today or a second tap on the tab opens at the top, where the hero shows the
  // day. The hero is always the same row, so the alignment flips by a hair to ask again.
  const [taps, setTaps] = useState(0)
  useTabReselect('calendar', () => setTaps((n) => n + 1))
  const seen = useRef({ id: model.id, land, n: 0 })
  if (seen.current.id !== model.id || seen.current.land !== land) seen.current = { id: model.id, land, n: seen.current.n + 1 }

  return (
    <List
      anchorItem={{ type: 'hero', key: 'hero', alignment: (seen.current.n + taps) % 2 === 1 ? 0.000001 : 0 }}
      dataSource={source}
      renderers={renderers}
      estimatedItemSize={64}
      layout={{ flex: 1 }}
      contentPadding={{ bottom: 32 }}
      showsVerticalScrollIndicator={false}
    />
  )
}

function DayPanchang({ day, lang, primary }: Pick<Rows['hero'], 'day' | 'lang' | 'primary'>) {
  const t = useTheme()
  const ne = lang === 'ne'
  const date = (primary === 'bs' && bsLabel(day, lang, true)) || adLabel(day, lang, true)
  const tithi = patroTithi(day)
  const ends = patroEnds(day)
  const repeated = patroTithi(day - 1) === tithi
  const skipped = tithiName((tithi + 1) % 30, ne)
  const note = ends.length === 2
    ? ne ? `${skipped} दुई सूर्योदयबीच सुरु भएर सकिन्छ (तिथि क्षय)।` : `${skipped} begins and ends between sunrises (Kshaya).`
    : ends.length === 0 || repeated
      ? ne ? 'यो तिथि लगातार दुई सूर्योदयमा पर्छ (तिथि वृद्धि)।' : 'This tithi spans two sunrises (Vriddhi).'
      : ''
  return (
    <View layout={{ paddingHorizontal: 16, gap: 10 }}>
      <T size="footnote" color={t.secondary}>{`${weekdayName(day, lang)} · ${date}`}</T>
      <T size="headline" weight="bold">{patroDate(day, lang).full}</T>
      {note !== '' && <T size="sm" color={t.primaryText}>{note}</T>}
      <PanchangSchedule day={day} lang={lang} primary={primary} bare />
    </View>
  )
}

function HeroRow({ day, tithi, today, label, date, other, title, paksha, observances, riseLabel, setLabel, rise, set, dark, lang }: Rows['hero']) {
  const t = dark ? DARK : LIGHT
  const ne = lang === 'ne'
  const ends = patroEnds(day)
  return (
    <View layout={{ marginHorizontal: 16, marginTop: 8, padding: 16, gap: 10 }} style={{ cornerRadius: RADIUS.group, background: t.groupedCard }}>
      <View layout={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View layout={{ flex: 1, gap: 2 }}>
          <T size="footnote" weight="semibold" color={today ? t.primaryText : t.secondary}>{`${label} · ${date}`}</T>
          <Pressable onPress={() => actions.explain(tithi, paksha, day)} haptic="selection" layout={{ minHeight: 42, justifyContent: 'center' }}>
            <T size={26} weight="bold" color={t.foreground}>{title}</T>
          </Pressable>
          <T size="sm" color={t.secondary}>{paksha}</T>
          <T size="caption" color={t.secondary}>{other}</T>
        </View>
        <MoonGlobe tithi={tithi} onTap={() => actions.moon(tithi)} layout={{ width: 78, height: 78 }} />
      </View>
      {observances !== '' && <T size="sm" weight="semibold" color={t.primaryText}>{observances}</T>}
      <Pressable onPress={() => actions.pick(day)} haptic="selection"
        layout={{ paddingHorizontal: 12, paddingVertical: 10, gap: 10, flexDirection: 'row', alignItems: 'center', minHeight: 52 }}
        style={{ background: t.primarySoft, cornerRadius: 14 }}>
        <View layout={{ flex: 1, gap: 4 }}>
          {ends.length === 0 && <T weight="semibold" color={t.primaryText}>{ne ? 'अर्को सूर्योदयसम्म' : 'Through next sunrise'}</T>}
          {ends.map((at, i) => {
            const clock = nepalClock(at, lang)
            const when = clock.day > day ? (ne ? 'भोलिपल्ट ' : 'Next day ') : ''
            const name = tithiName((patroTithi(day) + i + 1) % 30, ne)
            return <T key={at} weight="semibold" color={t.primaryText}>{`${when}${clock.label} · ${ne ? 'उपरान्त' : 'Then'} ${name}`}</T>
          })}
          <T size="caption" color={t.secondary}>{nationalDay(day)
            ? ne ? 'राष्ट्रिय पञ्चाङ्ग · नेपाल समय' : 'National Panchang · Nepal time'
            : ne ? 'गणना गरिएको · नेपाल समय' : 'Calculated · Nepal time'}</T>
        </View>
        <Icon name="chevron-right" size={18} color={t.primaryText} />
      </Pressable>
      <T size="footnote" color={t.secondary}>{`${riseLabel} ${rise}    ·    ${setLabel} ${set}`}</T>
    </View>
  )
}

function FilterRow({ mode, allLabel, keyLabel, dark }: Rows['filter']) {
  const t = dark ? DARK : LIGHT
  return (
    <View
      layout={{ flexDirection: 'row', padding: 4, marginHorizontal: 16, marginTop: 12 }}
      style={{ background: t.groupedCard, cornerRadius: 24 }}
    >
      {(['all', 'key'] as const).map((value) => (
        <Pressable
          key={value}
          onPress={() => actions.setFilter(value)}
          haptic="selection"
          layout={{ flex: 1, minHeight: 40, paddingVertical: 6, paddingHorizontal: 8, justifyContent: 'center' }}
          style={{ background: value === mode ? (dark ? '#55565a' : '#ffffff') : undefined, cornerRadius: 20 }}
        >
          <T size="sm" weight={value === mode ? 'bold' : 'medium'} textAlign="center" color={value === mode ? t.foreground : t.secondary} iosRenderer="label">
            {value === 'all' ? allLabel : keyLabel}
          </T>
        </Pressable>
      ))}
    </View>
  )
}

function PakshaRow({ title, month, span, endsLabel, dark }: Rows['paksha']) {
  const t = dark ? DARK : LIGHT
  return (
    <View layout={{ marginHorizontal: 20, marginTop: 22, marginBottom: 2, gap: 3 }}>
      <View layout={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
        <T size="headline" weight="bold" color={t.foreground} layout={{ flex: 1 }} iosRenderer="label">{title}</T>
        <T size="footnote" weight="semibold" color={t.secondary}>{endsLabel}</T>
      </View>
      <View layout={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 10, rowGap: 3 }}>
        <T size="footnote" weight="medium" color={t.secondary} iosRenderer="label" layout={{ maxWidth: '100%' }}>{month}</T>
        <T size="footnote" weight="medium" color={t.secondary} iosRenderer="label" layout={{ maxWidth: '100%' }}>{span}</T>
      </View>
    </View>
  )
}

/** A day and its events share one card: the day row is its top, the last event its bottom. */
function dayCard(t: Theme, today: boolean, selected: boolean): string {
  return today ? t.primarySoft : selected ? t.selected : t.groupedCard
}

function DayRow({ day, end, tomorrow, num, wd, tithi, highlight, title, sub, red, today, selected, anomaly, alone, dark }: Rows['day']) {
  const t = dark ? DARK : LIGHT
  const accent = today || highlight
  const holiday = today && !dark ? t.danger : t.holiday
  return (
    <Pressable
      onPress={() => actions.pick(day)}
      onLongPress={() => actions.long(day)}
      haptic="selection"
      pressScale={alone ? 0.985 : 1}
      layout={{
        flexDirection: 'row', alignItems: 'center', gap: 9, marginHorizontal: 16, marginTop: 4,
        paddingLeft: 10, paddingRight: 14, paddingVertical: 10, minHeight: 62,
      }}
      style={{ background: dayCard(t, today, selected), cornerRadius: RADIUS.card, maskedCorners: alone ? undefined : ['topLeft', 'topRight'] }}
    >
      <View layout={{ minWidth: 44, maxWidth: '25%' }}>
        <T size={21} weight="bold" color={red ? holiday : today ? t.primaryText : t.foreground} textAlign="center" iosRenderer="label">{num}</T>
        <T size="caption" weight="semibold" color={red ? holiday : t.secondary} textAlign="center" iosRenderer="label">{wd}</T>
      </View>
      <MoonGlyph tithi={tithi} size={MOON} dark={dark} sphere />
      <View layout={{ flex: 1, gap: 2 }}>
        <T weight={accent ? 'bold' : 'semibold'} color={accent ? t.primaryText : t.foreground} iosRenderer="label">{title}</T>
        <T size="footnote" color={anomaly ? t.warning : t.secondary} iosRenderer="label">{sub}</T>
      </View>
      <View layout={{ alignItems: 'flex-end', maxWidth: '30%', gap: 2 }}>
        <T size="sm" weight="semibold" color={t.foreground}>{end}</T>
        {tomorrow !== '' && <T size="caption" color={t.secondary}>{tomorrow}</T>}
      </View>
    </Pressable>
  )
}

/** The moon in a day row; an event's icon is centred under it. */
const MOON = 30

function DetailRow({ day, id, routine, f, text, sub, icon, holiday, today, selected, last, dark }: Rows['detail']) {
  const t = dark ? DARK : LIGHT
  return (
    <Pressable
      onPress={() => f !== undefined ? actions.festival(f) : id === undefined ? actions.pick(day) : actions.open(id, routine === true)}
      haptic="selection"
      pressScale={1}
      layout={{
        marginHorizontal: 16, paddingLeft: 66, paddingRight: 14, minHeight: last ? 50 : 44, paddingTop: 4, paddingBottom: last ? 10 : 4,
        flexDirection: 'row', alignItems: 'center', gap: 12,
      }}
      style={{ background: dayCard(t, today, selected), cornerRadius: last ? RADIUS.card : 0, maskedCorners: ['bottomLeft', 'bottomRight'] }}
    >
      <View layout={{ width: MOON, alignItems: 'center' }}>
        <EventMark source={f?.source} icon={icon} size={22} color={holiday ? t.holiday : t.primaryText} />
      </View>
      <View layout={{ flex: 1 }}>
        <T size="sm" weight="medium" color={holiday ? t.holiday : t.foreground} iosRenderer="label">{text}</T>
        {sub !== undefined && sub !== '' && <T size="caption" color={t.secondary} numberOfLines={1} iosRenderer="label">{sub}</T>}
      </View>
    </Pressable>
  )
}

function EmptyRow({ text, dark }: Rows['empty']) {
  const t = dark ? DARK : LIGHT
  return (
    <View layout={{ paddingHorizontal: 24, paddingVertical: 32 }}>
      <T size="sm" color={t.secondary} textAlign="center" iosRenderer="label">{text}</T>
    </View>
  )
}
