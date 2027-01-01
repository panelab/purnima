package app.purnima.calendar

import java.time.LocalDate
import java.time.YearMonth

/** One month of a calendar: where it starts, how long it is, and its name. */
class WidgetMonth(val first: Long, val length: Int, val month: Int, val year: Int)

/** A tithi, 0 Shukla Pratipada to 29 Aunsi, with the milliseconds it starts and ends at. */
class WidgetTithi(val index: Int, val start: Long, val end: Long)

/** BS months, tithis and public holidays from res/raw/months (assets/widgetData.ts writes it and says what each line is). */
class WidgetCalendar(lines: List<String>) {
    class Holiday(val en: String, val ne: String)

    /** First day of each BS month from Baisakh 1970, and the day after the last one. */
    private val starts: LongArray
    private val tithiFrom = lines[2].toLong()
    private val tithis = lines[3]
    private val times = lines[4].split('|')
    private val holidays = HashMap<Long, Holiday>()

    init {
        val lengths = lines[1]
        starts = LongArray(lengths.length + 1)
        starts[0] = lines[0].toLong()
        lengths.forEachIndexed { i, digit -> starts[i + 1] = starts[i] + 29 + digit.digitToInt() }
        for (line in lines.drop(5)) {
            val (day, en, ne) = line.split('|')
            holidays[tithiFrom + day.toLong()] = Holiday(en, ne)
        }
    }

    /** 0 Shukla Pratipada to 29 Aunsi, or null outside the years the file covers. */
    fun tithi(day: Long): Int? = tithis.getOrNull((day - tithiFrom).toInt())?.digitToInt(36)

    /** The tithi running at a moment, as the national Panchang times it; null outside the years the file covers. */
    fun tithiAt(now: Long): WidgetTithi? {
        var at = times[1].toLong()
        val minute = Math.floorDiv(now, 60_000L)
        if (minute < at) return null
        val lengths = times[2]
        for (i in 0 until lengths.length / 3) {
            val end = at + lengths.substring(i * 3, i * 3 + 3).toInt(36)
            if (minute < end) return WidgetTithi((times[0].toInt() + i) % 30, at * 60_000, end * 60_000)
            at = end
        }
        return null
    }

    fun holiday(day: Long): Holiday? = holidays[day]

    /** The BS month with this day in it, moved on by `offset` months; null past either end of the table. */
    fun bsMonth(day: Long, offset: Int = 0): WidgetMonth? {
        if (day < starts.first() || day >= starts.last()) return null
        val found = starts.binarySearch(day)
        val i = (if (found >= 0) found else -found - 2) + offset
        if (i < 0 || i >= starts.size - 1) return null
        return WidgetMonth(starts[i], (starts[i + 1] - starts[i]).toInt(), i % 12, 1970 + i / 12)
    }

    fun adMonth(day: Long, offset: Int = 0): WidgetMonth {
        val m = YearMonth.from(LocalDate.ofEpochDay(day)).plusMonths(offset.toLong())
        return WidgetMonth(m.atDay(1).toEpochDay(), m.lengthOfMonth(), m.monthValue - 1, m.year)
    }

    companion object {
        /** 0 is Sunday. */
        fun weekday(day: Long): Int = Math.floorMod(day + 4, 7L).toInt()
    }
}
