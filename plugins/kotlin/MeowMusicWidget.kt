package com.smartisland.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Matrix
import android.graphics.Rect
import android.graphics.BitmapShader
import android.graphics.Shader
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.text.SpannableString
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.media.AudioManager
import android.util.Base64
import android.view.KeyEvent
import android.view.View
import android.widget.RemoteViews
import androidx.core.app.NotificationManagerCompat

/** Music player widget (title, equalizer, live lyrics, a vinyl record with a large album cover and the tonearm, progress and controls). All state comes from the existing MediaListener (media sessions); this adds no service and no audio access. */
class MeowMusicWidget : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, m: AppWidgetManager, ids: IntArray) {
        val st = MeowMusic.state(ctx.applicationContext)
        for (id in ids) m.updateAppWidget(id, MeowMusic.build(ctx, st, MeowMusic.barWidthDp(m, id)))
        MeowMusic.syncTick(ctx.applicationContext, st)
    }
    /** The bar is drawn at the widget's real width, so redraw when the user resizes it. */
    override fun onAppWidgetOptionsChanged(ctx: Context, m: AppWidgetManager, id: Int, options: android.os.Bundle) {
        m.updateAppWidget(id, MeowMusic.build(ctx, MeowMusic.state(ctx.applicationContext), MeowMusic.barWidthDp(m, id)))
    }
    override fun onDisabled(ctx: Context) { MeowMusic.forget(); MeowMusic.stopTick() }   // last widget removed: nothing left to keep in sync
}

/** Receives the widget's button taps (not exported: only this app's PendingIntents can reach it). */
class MeowMusicActionReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, i: Intent) { try { MeowMusic.act(ctx.applicationContext, i.action ?: return) } catch (e: Exception) { } }
}

object MeowMusic {
    const val PREV = "com.smartisland.app.MUSIC_PREV"
    const val PLAY = "com.smartisland.app.MUSIC_PLAY"
    const val NEXT = "com.smartisland.app.MUSIC_NEXT"
    @Volatile private var lastSig = ""

    private fun rid(ctx: Context, type: String, name: String) = ctx.resources.getIdentifier(name, type, ctx.packageName)
    fun forget() { lastSig = "" }

    class MusicState(val view: MusicView, val playing: Boolean, val canPrev: Boolean, val canNext: Boolean, val art: String?, val pos: Long = -1L, val dur: Long = 0L, val posAt: Long = 0L)

    private val h = Handler(Looper.getMainLooper())
    @Volatile private var appCtx: Context? = null
    private const val TICK_MS = 5000L
    private const val LYRIC_TICK_MS = 1000L
    private val tickRun = Runnable { tick() }
    private val lyricRun = Runnable { lyricTick() }

    private fun hasAccess(ctx: Context) = try { NotificationManagerCompat.getEnabledListenerPackages(ctx).contains(ctx.packageName) } catch (e: Exception) { false }

    fun state(ctx: Context): MusicState {
        val s = MediaListener.snapshot
        val active = s["active"] == true
        val playing = s["playing"] == true
        val art = (s["art"] as? String)?.takeIf { it.isNotEmpty() }
        val dancing = Cfg.read(ctx).optBoolean("dancingCat", true)
        val v = MusicWidgetLogic.view(hasAccess(ctx), active, playing, s["title"] as? String, s["artist"] as? String, art != null, dancing, art?.hashCode() ?: 0)
        fun num(k: String, d: Long) = (s[k] as? Double)?.toLong() ?: d
        // the player shows live lyrics: the same lookup the ESP32 uses (cached per song, only when the user switched lyrics on, never for video apps)
        try {
            DeviceExtras.Lyrics.update(ctx, active && !Provider.isVideo((s["app"] as? String) ?: ""), (s["title"] as? String) ?: "", (s["artist"] as? String) ?: "",
                (s["album"] as? String) ?: "", (num("duration", 0L) / 1000L).toInt())
        } catch (e: Exception) { }
        return MusicState(v, playing, s["canPrev"] == true, s["canNext"] == true, art, num("position", -1L), num("duration", 0L), num("posAt", 0L))
    }

    /** The record is drawn this many dp square; the layout shrinks it to fit when the widget is short (see meow_widget_music_*.xml). */
    const val RECORD_DP = 120f
    /** The album cover's diameter as a share of the record (it was 0.61; the grooves and the rim stay visible around it). */
    const val ART_SHARE = 0.72f

    private var recordKey = ""
    private var recordBmp: Bitmap? = null

    private fun drawable(ctx: Context, name: String): Bitmap? = BitmapFactory.decodeResource(ctx.resources, rid(ctx, "drawable", name))

    /**
     * Record, cover and tonearm composed into ONE bitmap, so they always line up exactly however far the launcher scales the picture down.
     * The cover is centre-cropped to a circle on the record's label. With no cover the record's own label shows. The arm rests on the
     * record while a track plays and is lifted away otherwise. The last result is kept, because the widget redraws every second but the
     * picture only changes with the cover, the play state or the size.
     */
    @Synchronized private fun record(ctx: Context, artB64: String?, playing: Boolean, px: Int): Bitmap {
        val key = "${artB64?.hashCode() ?: 0}|${artB64?.length ?: 0}|$playing|$px"
        val hit = recordBmp
        if (hit != null && recordKey == key) return hit
        val out = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
        val c = Canvas(out)
        val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        val whole = Rect(0, 0, px, px)
        drawable(ctx, "meow_vinyl")?.let { c.drawBitmap(it, null, whole, p) }
        if (artB64 != null) {
            try {
                val raw = Base64.decode(artB64, Base64.DEFAULT)
                val bm = BitmapFactory.decodeByteArray(raw, 0, raw.size)
                if (bm != null) {
                    val side = minOf(bm.width, bm.height)
                    val square = Bitmap.createBitmap(bm, (bm.width - side) / 2, (bm.height - side) / 2, side, side)
                    val d = Math.round(px * ART_SHARE)
                    val sh = BitmapShader(Bitmap.createScaledBitmap(square, d, d, true), Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
                    sh.setLocalMatrix(Matrix().apply { setTranslate((px - d) / 2f, (px - d) / 2f) })
                    val cp = Paint(Paint.ANTI_ALIAS_FLAG); cp.shader = sh
                    c.drawCircle(px / 2f, px / 2f, d / 2f, cp)
                }
            } catch (e: Exception) { }
        }
        drawable(ctx, if (playing) "meow_tonearm_play" else "meow_tonearm_rest")?.let { c.drawBitmap(it, null, whole, p) }
        recordKey = key; recordBmp = out
        return out
    }

    private fun btn(ctx: Context, action: String, code: Int): PendingIntent =
        PendingIntent.getBroadcast(ctx, code, Intent(ctx, MeowMusicActionReceiver::class.java).setAction(action), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    /** Two layouts on purpose: the "play" layout holds the frame animators, the "idle" layout has none, so nothing animates or wakes when music is not playing. */
    private fun layoutName(vw: MusicView) = if (vw.animate) "meow_widget_music_play" else "meow_widget_music_idle"

    /** Usable bar width: the widget's width minus its 14 dp side padding. */
    fun barWidthDp(m: AppWidgetManager, id: Int): Int = try { (m.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 300) - 28).coerceIn(120, 900) } catch (e: Exception) { 276 }

    private fun hasSession(vw: MusicView) = vw.mode == MusicMode.PLAYING || vw.mode == MusicMode.PAUSED

    /** Bar bitmap + elapsed/total labels. Used by the full redraw and, alone, by the 5-second tick. */
    private fun applyProgress(ctx: Context, v: RemoteViews, s: MusicState, widthDp: Int) {
        val dens = ctx.resources.displayMetrics.density
        val now = MusicProgress.now(s.pos, s.posAt, s.playing, System.currentTimeMillis(), s.dur)
        v.setImageViewBitmap(rid(ctx, "id", "meow_bar"), MusicBarRenderer.render(Math.round(widthDp * dens), dens, MusicProgress.fraction(now, s.dur)))
        v.setTextViewText(rid(ctx, "id", "meow_elapsed"), MusicProgress.fmt(now))
        v.setTextViewText(rid(ctx, "id", "meow_total"), MusicProgress.fmt(s.dur))
        v.setContentDescription(rid(ctx, "id", "meow_bar"), "Progress " + MusicProgress.fmt(now) + " of " + MusicProgress.fmt(s.dur))
    }

    private val SUNG = 0xFFC58BFF.toInt()          // the part of the current line that has been sung
    private val LINE_STATUS = 0xFF8F86C8.toInt()    // "Lyrics are off" and the like

    /**
     * Previous / current / next lyric line. The current line is highlighted word by word up to the song's position. Plain TextViews, so every script
     * (Devanagari, Urdu right-to-left, ...) is shaped by Android itself. Also used alone by the 1-second tick below (partial update).
     */
    private fun applyLyrics(ctx: Context, v: RemoteViews, s: MusicState) {
        val idPrev = rid(ctx, "id", "meow_ly_prev"); val idCur = rid(ctx, "id", "meow_ly_cur"); val idNext = rid(ctx, "id", "meow_ly_next")
        var prev: CharSequence = ""; var cur: CharSequence = ""; var next: CharSequence = ""
        var live = false
        if (hasSession(s.view)) {
            val st = DeviceExtras.Lyrics.state
            if (st == DeviceProtocol.LY_AVAILABLE) {
                val pos = MusicProgress.now(s.pos, s.posAt, s.playing, System.currentTimeMillis(), s.dur)
                val lp = DeviceExtras.Lyrics.leadPos(ctx, pos)
                val c = DeviceExtras.Lyrics.current(lp)
                prev = c.prev; next = c.next
                val sp = SpannableString(c.cur)
                val n = MusicWidgetLogic.sungChars(c.cur, DeviceExtras.Lyrics.lineFraction(lp)).coerceAtMost(c.cur.length)
                if (n > 0) sp.setSpan(ForegroundColorSpan(SUNG), 0, n, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                cur = sp; live = true
            } else cur = MusicWidgetLogic.lyricStatus(st)
        }
        v.setTextViewText(idPrev, prev); v.setTextViewText(idCur, cur); v.setTextViewText(idNext, next)
        v.setTextColor(idCur, if (live) 0xFFFFFFFF.toInt() else LINE_STATUS)
    }

    fun build(ctx: Context, s: MusicState, widthDp: Int = 276): RemoteViews {
        val vw = s.view
        val v = RemoteViews(ctx.packageName, rid(ctx, "layout", layoutName(vw)))
        v.setTextViewText(rid(ctx, "id", "meow_title"), vw.title)
        v.setTextViewText(rid(ctx, "id", "meow_artist"), vw.artist)
        val play = rid(ctx, "id", "meow_play")
        v.setImageViewResource(play, rid(ctx, "drawable", if (s.playing) "ic_meow_pause" else "ic_meow_play"))
        v.setOnClickPendingIntent(rid(ctx, "id", "meow_prev"), btn(ctx, PREV, 11))
        v.setOnClickPendingIntent(play, btn(ctx, PLAY, 12))
        v.setOnClickPendingIntent(rid(ctx, "id", "meow_next"), btn(ctx, NEXT, 13))
        val sess = hasSession(vw)
        v.setInt(rid(ctx, "id", "meow_prev"), "setImageAlpha", if (sess && !s.canPrev) 90 else 255)    // unsupported controls look disabled
        v.setInt(rid(ctx, "id", "meow_next"), "setImageAlpha", if (sess && !s.canNext) 90 else 255)
        v.setOnClickPendingIntent(rid(ctx, "id", "meow_root"),
            PendingIntent.getActivity(ctx, 14, ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: Intent(), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        val showCover = vw.showArt && s.art != null
        v.setImageViewBitmap(rid(ctx, "id", "meow_art"), record(ctx, if (showCover) s.art else null, sess && s.playing, Math.round(RECORD_DP * ctx.resources.displayMetrics.density)))
        val bar = MusicProgress.hasProgress(sess, s.pos, s.dur)
        v.setViewVisibility(rid(ctx, "id", "meow_bar"), if (bar) View.VISIBLE else View.GONE)   // live streams / no session: no fake progress
        v.setViewVisibility(rid(ctx, "id", "meow_elapsed"), if (bar) View.VISIBLE else View.INVISIBLE)
        v.setViewVisibility(rid(ctx, "id", "meow_total"), if (bar) View.VISIBLE else View.INVISIBLE)
        if (bar) applyProgress(ctx, v, s, widthDp)
        applyLyrics(ctx, v, s)
        return v
    }

    /** Called by MediaListener on track / playback changes and by the settings bridge. Does nothing if no widget is on the home screen. */
    fun refresh(ctx: Context, force: Boolean = false) {
        try {
            val app = ctx.applicationContext
            val m = AppWidgetManager.getInstance(app)
            val ids = m.getAppWidgetIds(ComponentName(app, MeowMusicWidget::class.java))
            if (ids.isEmpty()) { lastSig = ""; return }
            val st = state(app)
            syncTick(app, st)
            // while paused nothing ticks, so a seek must change the signature to be drawn
            val sig = st.view.sig + "|" + (if (st.playing) 0L else st.pos / 1000) + "|" + st.dur
            if (!force && sig == lastSig) return                  // identical picture: no redraw, no battery
            lastSig = sig
            for (id in ids) m.updateAppWidget(id, build(app, st, barWidthDp(m, id)))
        } catch (e: Exception) { }
    }

    /**
     * Keeps the bar and times moving while a track plays: one tiny partial update every 5 s (only the bar image and two labels, so the
     * equalizer animation is not restarted), only while the screen is on. Handler timers do not wake a sleeping phone; the tick stops on pause.
     */
    fun syncTick(app: Context, st: MusicState) {
        appCtx = app
        h.removeCallbacks(tickRun); h.removeCallbacks(lyricRun)
        if (st.playing && MusicProgress.hasProgress(true, st.pos, st.dur)) h.postDelayed(tickRun, TICK_MS)
        if (st.playing && DeviceExtras.Lyrics.state == DeviceProtocol.LY_AVAILABLE) h.postDelayed(lyricRun, LYRIC_TICK_MS)   // lyric lines + word highlight, text only
    }
    fun stopTick() { h.removeCallbacks(tickRun); h.removeCallbacks(lyricRun) }

    private fun lyricTick() {
        val app = appCtx ?: return
        try {
            val m = AppWidgetManager.getInstance(app)
            val ids = m.getAppWidgetIds(ComponentName(app, MeowMusicWidget::class.java))
            if (ids.isEmpty()) return
            val st = state(app)
            if (!st.playing || DeviceExtras.Lyrics.state != DeviceProtocol.LY_AVAILABLE) return
            if ((app.getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive) {
                for (id in ids) {
                    val p = RemoteViews(app.packageName, rid(app, "layout", layoutName(st.view)))
                    applyLyrics(app, p, st)
                    m.partiallyUpdateAppWidget(id, p)
                }
            }
            h.postDelayed(lyricRun, LYRIC_TICK_MS)
        } catch (e: Exception) { }
    }

    private fun tick() {
        val app = appCtx ?: return
        try {
            val m = AppWidgetManager.getInstance(app)
            val ids = m.getAppWidgetIds(ComponentName(app, MeowMusicWidget::class.java))
            if (ids.isEmpty()) return
            val st = state(app)
            if (!st.playing || !MusicProgress.hasProgress(true, st.pos, st.dur)) return
            if ((app.getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive) {
                for (id in ids) {
                    val p = RemoteViews(app.packageName, rid(app, "layout", layoutName(st.view)))
                    applyProgress(app, p, st, barWidthDp(m, id))
                    applyLyrics(app, p, st)                      // also keeps the status line ("Looking for lyrics", "No lyrics found") current
                    m.partiallyUpdateAppWidget(id, p)
                }
            }
            h.postDelayed(tickRun, TICK_MS)
        } catch (e: Exception) { }
    }

    private fun key(ctx: Context, code: Int) {
        val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code)); am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
    }

    /** Buttons drive the REAL media session. Without notification access there is no controller, so a media key is sent to whatever player is active. */
    fun act(ctx: Context, action: String) {
        val t = MediaListener.controller?.transportControls
        val playing = MediaListener.snapshot["playing"] == true
        when (action) {
            PREV -> if (t != null) t.skipToPrevious() else key(ctx, KeyEvent.KEYCODE_MEDIA_PREVIOUS)
            NEXT -> if (t != null) t.skipToNext() else key(ctx, KeyEvent.KEYCODE_MEDIA_NEXT)
            PLAY -> if (t != null) { if (playing) t.pause() else t.play() } else key(ctx, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE)
        }
        // the widget redraws when the player reports its new state (MediaListener -> refresh); no timers needed here
    }
}
