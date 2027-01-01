package app.purnima.calendar

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import java.time.LocalDate
import java.time.ZoneId

/** A home screen widget that shows today, so it is drawn again at every turn of the day. */
abstract class DayWidget : AppWidgetProvider() {
    companion object {
        const val ACTION_MIDNIGHT = "app.purnima.calendar.WIDGET_MIDNIGHT"
    }

    protected abstract fun update(context: Context, manager: AppWidgetManager, id: Int)

    /** The day changed, or the clock did. */
    protected open fun onNewDay(context: Context, ids: IntArray) {}

    /** When it should be drawn again before the day is out, if it shows something that changes sooner. */
    protected open fun nextChange(context: Context): Long? = null

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { update(context, manager, it) }
        scheduleMidnight(context)
    }

    override fun onDisabled(context: Context) {
        (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(midnightIntent(context))
    }

    /*
     * The turn of the day. Android 8+ no longer delivers DATE_CHANGED to manifest receivers, so the
     * widget only redrew on its hourly update and could show yesterday for up to an hour. An exact
     * alarm one second past local midnight, aimed at this widget class, redraws it on time; each
     * redraw sets the next one. A widget with a `nextChange` of its own gets the alarm for that if it is sooner.
     */
    private fun midnightIntent(context: Context): PendingIntent =
        PendingIntent.getBroadcast(context, javaClass.name.hashCode(), Intent(context, javaClass).setAction(ACTION_MIDNIGHT),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    private fun scheduleMidnight(context: Context) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val midnight = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli() + 1_000
        val at = minOf(midnight, nextChange(context)?.plus(1_000) ?: midnight)
        if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.S || am.canScheduleExactAlarms()) {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC, at, midnightIntent(context))
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC, at, midnightIntent(context))
        }
    }

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
        update(context, manager, id)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action in listOf(ACTION_MIDNIGHT, Intent.ACTION_DATE_CHANGED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED)) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, javaClass))
            onNewDay(context, ids)
            onUpdate(context, manager, ids)
        }
    }
}
