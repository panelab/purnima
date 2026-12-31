package app.purnima.calendar

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.*
import android.widget.RemoteViews
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

class NepaliWidget : YearWidget()
class EnglishWidget : YearWidget()

open class YearWidget : DayWidget() {
    private val nepali = this is NepaliWidget
    private val months = "बैशाख जेठ असार साउन भदौ असोज कात्तिक मंसिर पुस माघ फागुन चैत".split(" ")
    private val weekdays = "सोमबार मंगलबार बुधबार बिहिबार शुक्रबार शनिबार आइतबार".split(" ")

    private data class BsDate(val month: Int, val day: Int, val year: Int)

    private fun digits(value: Int) = value.toString().map { "०१२३४५६७८९"[it.digitToInt()] }.joinToString("")

    override fun update(context: Context, manager: AppWidgetManager, id: Int) {
        val date = LocalDate.now()
        val bs = if (this is EnglishWidget) null else nepaliDate(context, date)
        val weekday = if (nepali) weekdays[date.dayOfWeek.value - 1]
            else date.format(DateTimeFormatter.ofPattern("EEEE", Locale.ENGLISH))
        val month = if (nepali) bs?.let { months[it.month] } ?: "मिति उपलब्ध छैन"
            else date.format(DateTimeFormatter.ofPattern("MMMM", Locale.ENGLISH))
        val day = if (nepali) bs?.let { digits(it.day) } ?: "–" else date.dayOfMonth.toString()
        val detail = when {
            nepali -> bs?.let { digits(it.year) } ?: ""
            bs == null -> date.year.toString()
            else -> {
                val names = "Baisakh Jestha Asar Shrawan Bhadra Asoj Kartik Mangsir Poush Magh Falgun Chaitra".split(" ")
                "${names[bs.month]} ${bs.day}, ${bs.year}"
            }
        }
        val wide = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) >= 240
        val bitmap = Bitmap.createBitmap(if (wide) 840 else 432, 432, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG)
        canvas.drawRoundRect(0f, 0f, bitmap.width.toFloat(), 432f, 72f, 72f,
            paint.apply { color = 0xff111111.toInt() })

        val medium = if (nepali) Typeface.create("sans-serif-medium", Typeface.NORMAL) else context.resources.getFont(R.font.dm_medium)
        val semibold = if (nepali) Typeface.DEFAULT_BOLD else context.resources.getFont(R.font.dm_semibold)
        val muted = 0xffbdbdbd.toInt()
        fun line(text: String, x: Float, centerY: Float, size: Float, width: Float,
                 font: Typeface, color: Int, tracking: Float = 0f, centered: Boolean = !wide) {
            paint.typeface = font
            paint.textAlign = if (centered) Paint.Align.CENTER else Paint.Align.LEFT
            paint.textSize = size
            paint.letterSpacing = if (nepali) 0f else tracking
            paint.color = color
            val measured = paint.measureText(text)
            if (measured > width) paint.textSize *= width / measured
            val bounds = Rect()
            paint.getTextBounds(text, 0, text.length, bounds)
            canvas.drawText(text, x, centerY - bounds.exactCenterY(), paint)
        }

        val heading = weekday.uppercase(Locale.ENGLISH)
        if (wide) {
            line(day, 212f, 216f, 278f, 326f, medium, Color.WHITE, -.055f, true)
            line(heading, 414f, 126f, 34f, 376f, semibold, muted, .11f)
            line(month, 414f, 211f, 68f, 376f, semibold, Color.WHITE)
            line(detail, 414f, 298f, 44f, 376f, medium, muted)
        } else {
            line(heading, 216f, 65f, 34f, 350f, semibold, muted, .11f)
            line(day, 216f, 186f, 209f, 350f, medium, Color.WHITE, -.055f)
            line(month, 216f, 312f, 47f, 350f, semibold, Color.WHITE)
            line(detail, 216f, 368f, 36f, 350f, medium, muted)
        }
        val views = RemoteViews(context.packageName, R.layout.year)
        views.setImageViewBitmap(R.id.year, bitmap)
        views.setContentDescription(R.id.year, "$weekday, $month $day, $detail")
        views.setOnClickPendingIntent(R.id.year, PendingIntent.getActivity(context, 0,
            Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE))
        manager.updateAppWidget(id, views)
    }

    private fun nepaliDate(context: Context, date: LocalDate): BsDate? {
        val data = context.resources.openRawResource(R.raw.months).bufferedReader().use { it.readLines() }
        var day = date.toEpochDay() - data[0].toLong()
        if (day >= 0) for ((index, digit) in data[1].withIndex()) {
            val length = 29 + digit.digitToInt()
            if (day < length) return BsDate(index % 12, day.toInt() + 1, 1970 + index / 12)
            day -= length
        }
        return null
    }
}
