package app.purnima.calendar

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import java.time.LocalDate

/** The Bikram Sambat month in Nepali, with the English date small under each day. */
class NepaliMonthWidget : MonthWidget(bikram = true, devanagari = true)

/** The Bikram Sambat month in English, with the English date small under each day. */
class NepaliEnglishMonthWidget : MonthWidget(bikram = true, devanagari = false)

/** The English month, with the Bikram Sambat date small under each day. */
class EnglishMonthWidget : MonthWidget(bikram = false, devanagari = false)

/**
 * A whole month on the home screen. The text is real TextViews, so the launcher draws it sharp at any
 * size and picks the light or dark colours itself. The arrows turn the month; a new day turns it back.
 */
abstract class MonthWidget(private val bikram: Boolean, private val devanagari: Boolean) : DayWidget() {
    companion object {
        private const val ACTION_TURN = "app.purnima.calendar.WIDGET_TURN"
        private const val EXTRA_TO = "to"
        val BS_NE = "बैशाख जेठ असार साउन भदौ असोज कात्तिक मंसिर पुस माघ फागुन चैत".split(" ")
        val BS_EN = "Baisakh Jestha Asar Shrawan Bhadra Asoj Kartik Mangsir Poush Magh Falgun Chaitra".split(" ")
        val AD_NE = "जनवरी फेब्रुअरी मार्च अप्रिल मे जुन जुलाई अगस्ट सेप्टेम्बर अक्टोबर नोभेम्बर डिसेम्बर".split(" ")
        val AD_EN = "January February March April May June July August September October November December".split(" ")
        val WEEK_NE = "आइत सोम मंगल बुध बिहि शुक्र शनि".split(" ")
        val WEEK_EN = "Sun Mon Tue Wed Thu Fri Sat".split(" ")
        val TITHI_NE = "प्रतिपदा द्वितीया तृतीया चतुर्थी पञ्चमी षष्ठी सप्तमी अष्टमी नवमी दशमी एकादशी द्वादशी त्रयोदशी चतुर्दशी".split(" ")
        val TITHI_EN = "Pratipada Dwitiya Tritiya Chaturthi Panchami Shashthi Saptami Ashtami Navami Dashami Ekadashi Dwadashi Trayodashi Chaturdashi".split(" ")

        @Volatile private var calendar: WidgetCalendar? = null
        fun calendar(context: Context): WidgetCalendar = calendar ?: WidgetCalendar(
            context.resources.openRawResource(R.raw.months).bufferedReader().use { it.readLines() }).also { calendar = it }

        fun tithiName(tithi: Int, devanagari: Boolean) = when (tithi) {
            14 -> if (devanagari) "पूर्णिमा" else "Purnima"
            29 -> if (devanagari) "औंसी" else "Aunsi"
            else -> (if (devanagari) TITHI_NE else TITHI_EN)[tithi % 15]
        }

        private fun turns(context: Context) = context.getSharedPreferences("month_widgets", Context.MODE_PRIVATE)
    }

    private fun num(value: Int) = if (devanagari) value.toString().map { "०१२३४५६७८९"[it.digitToInt()] }.joinToString("") else value.toString()
    private fun tithiName(tithi: Int) = tithiName(tithi, devanagari)
    private fun paksha(tithi: Int) = if (tithi < 15) (if (devanagari) "शुक्ल" else "Shukla") else (if (devanagari) "कृष्ण" else "Krishna")

    override fun onNewDay(context: Context, ids: IntArray) = forget(context, ids)
    override fun onDeleted(context: Context, ids: IntArray) = forget(context, ids)
    private fun forget(context: Context, ids: IntArray) = turns(context).edit().apply { ids.forEach { remove("$it") } }.apply()

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action != ACTION_TURN) return
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0)
        turns(context).edit().putInt("$id", intent.getIntExtra(EXTRA_TO, 0)).apply()
        update(context, AppWidgetManager.getInstance(context), id)
    }

    /** `slot` keeps the back, forward and title intents of one widget apart. */
    private fun turn(context: Context, id: Int, to: Int, slot: Int): PendingIntent =
        PendingIntent.getBroadcast(context, id * 3 + slot, Intent(context, javaClass).setAction(ACTION_TURN)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id).putExtra(EXTRA_TO, to),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    override fun update(context: Context, manager: AppWidgetManager, id: Int) {
        val data = calendar(context)
        val today = LocalDate.now().toEpochDay()
        val offset = turns(context).getInt("$id", 0)
        val at = { by: Int -> if (bikram) data.bsMonth(today, by) else data.adMonth(today, by) }
        val month = at(offset) ?: at(0) ?: return
        val last = month.first + month.length - 1
        val lead = WidgetCalendar.weekday(month.first)
        val rows = (lead + month.length + 6) / 7

        // Upright, a widget is its least width and its greatest height.
        val options = manager.getAppWidgetOptions(id)
        val width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH).takeIf { it > 0 } ?: 320
        val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT).takeIf { it > 0 } ?: 360
        val row = (height - 104f) / rows
        val withOther = row >= 30
        val withTithi = row >= 46 && width >= if (devanagari) 220 else 300
        val big = (row * if (withTithi) 0.32f else 0.42f).coerceIn(11f, 19f)

        val views = RemoteViews(context.packageName, R.layout.month)
        views.setTextViewText(R.id.month_title, "${name(month)} ${num(month.year)}")
        views.setTextViewText(R.id.month_other, otherMonths(data, month.first, last))
        val open = PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        views.setOnClickPendingIntent(R.id.month_root, open)
        // On another month the title is the way back to this one.
        views.setOnClickPendingIntent(R.id.month_heading, if (offset == 0) open else turn(context, id, 0, 0))
        for ((arrow, step) in listOf(R.id.month_back to -1, R.id.month_next to 1)) {
            val there = at(offset + step) != null
            views.setViewVisibility(arrow, if (there) View.VISIBLE else View.INVISIBLE)
            if (there) views.setOnClickPendingIntent(arrow, turn(context, id, offset + step, if (step < 0) 1 else 2))
        }
        views.setContentDescription(R.id.month_back, if (devanagari) "अघिल्लो महिना" else "Previous month")
        views.setContentDescription(R.id.month_next, if (devanagari) "अर्को महिना" else "Next month")

        views.removeAllViews(R.id.month_week)
        for ((i, day) in (if (devanagari) WEEK_NE else WEEK_EN).withIndex()) {
            views.addView(R.id.month_week, RemoteViews(context.packageName, if (i == 0 || i == 6) R.layout.month_weekday_off else R.layout.month_weekday)
                .apply { setTextViewText(R.id.weekday, day) })
        }

        views.removeAllViews(R.id.month_grid)
        for (r in 0 until rows) {
            val line = RemoteViews(context.packageName, R.layout.month_row)
            for (c in 0..6) {
                val day = month.first + r * 7 + c - lead
                if (day < month.first || day > last) {
                    line.addView(R.id.month_row, RemoteViews(context.packageName, R.layout.month_blank))
                    continue
                }
                val holiday = data.holiday(day)
                val layout = if (day == today) R.layout.month_today else if (c == 0 || c == 6 || holiday != null) R.layout.month_day_off else R.layout.month_day
                val cell = RemoteViews(context.packageName, layout)
                val number = (day - month.first).toInt() + 1
                val other = otherDay(data, day)
                val tithi = data.tithi(day)?.let(::tithiName)
                cell.setTextViewText(R.id.day_number, num(number))
                cell.setTextViewTextSize(R.id.day_number, TypedValue.COMPLEX_UNIT_DIP, big)
                cell.setTextViewText(R.id.day_other, other?.let { it.toString() } ?: "")
                cell.setViewVisibility(R.id.day_other, if (withOther) View.VISIBLE else View.GONE)
                cell.setTextViewText(R.id.day_tithi, tithi ?: "")
                cell.setViewVisibility(R.id.day_tithi, if (withTithi) View.VISIBLE else View.GONE)
                cell.setContentDescription(R.id.day, listOfNotNull("${name(month)} ${num(number)}", tithi,
                    holiday?.let { if (devanagari) it.ne else it.en }).joinToString(", "))
                line.addView(R.id.month_row, cell)
            }
            views.addView(R.id.month_grid, line)
        }

        views.setTextViewText(R.id.month_foot, foot(data, month, if (today in month.first..last) today else null))
        manager.updateAppWidget(id, views)
    }

    private fun name(m: WidgetMonth) = when {
        bikram && devanagari -> BS_NE[m.month]
        bikram -> BS_EN[m.month]
        else -> AD_EN[m.month]
    }

    /** The two months of the other calendar this one runs over. */
    private fun otherMonths(data: WidgetCalendar, first: Long, last: Long): String {
        val a = (if (bikram) data.adMonth(first) else data.bsMonth(first)) ?: return ""
        val b = (if (bikram) data.adMonth(last) else data.bsMonth(last)) ?: return ""
        val names = when {
            bikram && devanagari -> AD_NE
            bikram -> AD_EN
            else -> BS_EN
        }
        return "${names[a.month]}${if (a.year != b.year) " ${num(a.year)}" else ""} / ${names[b.month]} ${num(b.year)}"
    }

    private fun otherDay(data: WidgetCalendar, day: Long): Int? =
        (if (bikram) data.adMonth(day) else data.bsMonth(day))?.let { (day - it.first).toInt() + 1 }

    /** Today's tithi, then the next public holiday this month; on another month, its first one. */
    private fun foot(data: WidgetCalendar, month: WidgetMonth, today: Long?): String {
        val tithi = today?.let(data::tithi)?.let { if (it == 14 || it == 29) tithiName(it) else "${paksha(it)} ${tithiName(it)}" }
        val now = tithi?.let { if (devanagari) "आज $it" else "Today, $it" }
        val next = ((today ?: month.first) until month.first + month.length).firstOrNull { data.holiday(it) != null }
        val holiday = next?.let {
            val h = data.holiday(it)!!
            val label = if (devanagari) h.ne else h.en
            if (it == today) label else "${num((it - month.first).toInt() + 1)} $label"
        }
        return listOfNotNull(now, holiday).joinToString("  ·  ")
    }
}
