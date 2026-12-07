package com.smartisland.app

import java.util.concurrent.Executors

/**
 * Renders lyric masks (LyricBandRenderer) on a background thread and remembers the last few, so the main thread never draws text and a line that comes
 * back (a chorus, a seek) costs nothing. A mask is 2 240 bytes; 24 of them are about 54 KB.
 */
object LyricMasks {
    private val exec = Executors.newSingleThreadExecutor()
    private val cache = object : LinkedHashMap<String, ByteArray>(16, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, ByteArray>?): Boolean = size > 24
    }

    fun key(prev: String, cur: String, next: String): String = prev + "\u0001" + cur + "\u0001" + next

    /** Asks for the mask of three lines. [done] gets the mask, or an empty array when nothing could be drawn; it may run on the render thread or on the caller's. */
    fun request(prev: String, cur: String, next: String, done: (ByteArray) -> Unit) {
        val k = key(prev, cur, next)
        val hit = synchronized(cache) { cache[k] }
        if (hit != null) { done(hit); return }
        exec.execute {
            val m = try { LyricBandRenderer.render(prev, cur, next) } catch (e: Exception) { ByteArray(0) }
            if (m.size == DeviceProtocol.LYR_BYTES) synchronized(cache) { cache[k] = m }
            done(m)
        }
    }
}
