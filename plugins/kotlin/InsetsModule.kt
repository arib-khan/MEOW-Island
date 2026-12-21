package com.smartisland.app

import android.util.DisplayMetrics
import android.view.WindowManager
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * How much of the bottom system bar (gesture pill or 3-button bar) the app's content actually extends under, in dp.
 * Apps targeting Android 15 are drawn edge to edge, so without this the bottom tab bar sits under the system bar. On older Android versions the
 * content stops above the bar and the answer is 0, so nothing is padded twice. While the keyboard is open the content ends above it: also 0.
 */
class InsetsModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
    override fun getName() = "InsetsModule"

    @Suppress("DEPRECATION")
    @ReactMethod fun insetsBottom(p: Promise) {
        val act = currentActivity
        if (act == null) { p.resolve(0.0); return }
        act.runOnUiThread {
            try {
                val decor = act.window.decorView
                val bars = ViewCompat.getRootWindowInsets(decor)?.getInsets(WindowInsetsCompat.Type.systemBars())?.bottom ?: 0
                val content = act.findViewById<android.view.View>(android.R.id.content)
                val loc = IntArray(2)
                content.getLocationOnScreen(loc)
                val contentBottom = loc[1] + content.height
                val dm = DisplayMetrics()
                (act.getSystemService(android.content.Context.WINDOW_SERVICE) as WindowManager).defaultDisplay.getRealMetrics(dm)
                val barTop = dm.heightPixels - bars
                val overlap = (contentBottom - barTop).coerceIn(0, bars)
                p.resolve((overlap / dm.density).toDouble())
            } catch (e: Throwable) { p.resolve(0.0) }
        }
    }
}
