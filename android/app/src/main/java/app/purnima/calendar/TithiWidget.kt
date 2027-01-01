package app.purnima.calendar

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import java.io.File
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime

/** The tithi running now, in Nepali. */
class NepaliTithiWidget : TithiWidget(devanagari = true)

/** The tithi running now, in English. */
class EnglishTithiWidget : TithiWidget(devanagari = false)

/**
 * The app's tithi card on the home screen: the tithi running now, its moon, when it ends and how far along
 * it is. It is drawn again the minute the tithi changes. Times are Nepal's, as in the app.
 */
abstract class TithiWidget(private val devanagari: Boolean) : DayWidget() {
    private companion object {
        val NEPAL: ZoneId = ZoneId.of("Asia/Kathmandu")
        val WEEK_NE = "सोमबार मंगलबार बुधबार बिहिबार शुक्रबार शनिबार आइतबार".split(" ")
        val WEEK_EN = "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split(" ")
        /** The text sizes of the two layouts. */
        val WIDE = listOf(R.id.tithi_date to 12f, R.id.tithi_name to 27f, R.id.tithi_paksha to 13f, R.id.tithi_until to 14f)
        val SMALL = listOf(R.id.tithi_date to 11f, R.id.tithi_name to 21f, R.id.tithi_paksha to 12f, R.id.tithi_until to 12f)
        const val MOON = 280
        /** Goes up when the drawing of the moon changes, so a stored one is not used again. */
        const val MOON_LOOK = 1
    }

    private fun num(value: Int) = if (devanagari) value.toString().map { "०१२३४५६७८९"[it.digitToInt()] }.joinToString("") else value.toString()

    /** As the app writes it: "5:30 PM", "बेलुका ५:३०". */
    private fun clock(at: ZonedDateTime): String {
        val hour = (at.hour + 11) % 12 + 1
        if (!devanagari) return "$hour:${"%02d".format(java.util.Locale.ENGLISH, at.minute)} ${if (at.hour < 12) "AM" else "PM"}"
        val part = when (at.hour) {
            in 4..11 -> "बिहान"
            in 12..15 -> "दिउँसो"
            in 16..18 -> "बेलुका"
            else -> "राति"
        }
        return "$part ${num(hour)}:${if (at.minute < 10) "०" else ""}${num(at.minute)}"
    }

    override fun nextChange(context: Context): Long? = MonthWidget.calendar(context).tithiAt(System.currentTimeMillis())?.end

    override fun update(context: Context, manager: AppWidgetManager, id: Int) {
        val now = System.currentTimeMillis()
        val data = MonthWidget.calendar(context)
        val running = data.tithiAt(now)
        // Past the years with a Panchang the moon itself still says which tithi it is, without its times.
        val tithi = running?.index ?: MoonSky.phase(now).tithi
        val today = Instant.ofEpochMilli(now).atZone(NEPAL).toLocalDate()

        val options = manager.getAppWidgetOptions(id)
        val width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH).takeIf { it > 0 } ?: 250
        val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT).takeIf { it > 0 } ?: 150
        val wide = width >= 220

        val name = MonthWidget.tithiName(tithi, devanagari)
        val paksha = (if (tithi < 15) (if (devanagari) "शुक्ल पक्ष" else "Shukla paksha") else (if (devanagari) "कृष्ण पक्ष" else "Krishna paksha")) +
            " · ${num(tithi % 15 + 1)}/${num(15)}"
        val until = running?.let { until(Instant.ofEpochMilli(it.end).atZone(NEPAL), today) } ?: ""
        val date = date(data, today)

        val views = RemoteViews(context.packageName, if (wide) R.layout.tithi else R.layout.tithi_small)
        views.setTextViewText(R.id.tithi_date, date)
        views.setViewVisibility(R.id.tithi_date, if (height >= 120) View.VISIBLE else View.GONE)
        views.setTextViewText(R.id.tithi_name, name)
        views.setTextViewText(R.id.tithi_paksha, paksha)
        views.setViewVisibility(R.id.tithi_paksha, if (wide || height >= 170) View.VISIBLE else View.GONE)
        views.setTextViewText(R.id.tithi_until, until)
        // A taller tile reads from further away. The layouts are sized for the lowest one.
        val grow = (if (wide) minOf(height / 140f, width / 270f) else minOf(height / 165f, width / 125f)).coerceIn(1f, 1.4f)
        for ((text, size) in if (wide) WIDE else SMALL) views.setTextViewTextSize(text, TypedValue.COMPLEX_UNIT_DIP, size * grow)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val side = (if (wide) 78f else 48f) * grow
            views.setViewLayoutWidth(R.id.tithi_moon, side, TypedValue.COMPLEX_UNIT_DIP)
            views.setViewLayoutHeight(R.id.tithi_moon, side, TypedValue.COMPLEX_UNIT_DIP)
        }
        views.setImageViewBitmap(R.id.tithi_moon, moon(context, tithi))
        views.setViewVisibility(R.id.tithi_bar, if (running != null) View.VISIBLE else View.INVISIBLE)
        if (running != null) views.setProgressBar(R.id.tithi_bar, 1000, ((now - running.start) * 1000 / (running.end - running.start)).toInt(), false)
        views.setContentDescription(R.id.tithi_root, listOf(date, name, paksha, until).filter { it.isNotEmpty() }.joinToString(", "))
        views.setOnClickPendingIntent(R.id.tithi_root,
            PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE))
        manager.updateAppWidget(id, views)
    }

    private fun until(end: ZonedDateTime, today: LocalDate): String {
        val later = end.toLocalDate() > today
        return if (devanagari) "${if (later) "भोलि " else ""}${clock(end)} सम्म" else "Until ${if (later) "tomorrow, " else ""}${clock(end)}"
    }

    private fun date(data: WidgetCalendar, today: LocalDate): String {
        val day = today.toEpochDay()
        val month = data.bsMonth(day) ?: return ""
        val weekday = (if (devanagari) WEEK_NE else WEEK_EN)[today.dayOfWeek.value - 1]
        return "$weekday, ${(if (devanagari) MonthWidget.BS_NE else MonthWidget.BS_EN)[month.month]} ${num((day - month.first).toInt() + 1)}"
    }

    /** The same moon as the wallpaper, lit as at the end of the tithi like the app's. Drawn once a tithi, then kept. */
    private fun moon(context: Context, tithi: Int): Bitmap {
        val file = File(context.cacheDir, "tithi-moon-$MOON_LOOK-$tithi.png")
        if (file.exists()) BitmapFactory.decodeFile(file.path)?.let { return it }
        val map = context.assets.open("moon-lroc.jpg").use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = 2 })
        }!!
        val pixels = IntArray(map.width * map.height).also { map.getPixels(it, 0, map.width, 0, 0, map.width, map.height) }
        val bitmap = Bitmap.createBitmap(MoonSky.shade(pixels, map.width, map.height, MOON, (tithi + 1) * 12.0), MOON, MOON, Bitmap.Config.ARGB_8888)
        map.recycle()
        // Written beside and renamed: a second widget may be reading it.
        val part = File.createTempFile("tithi-moon", null, context.cacheDir)
        part.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
        part.renameTo(file)
        return bitmap
    }
}
