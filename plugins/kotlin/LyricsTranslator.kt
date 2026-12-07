package com.smartisland.app

import android.icu.text.Transliterator
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * Turns any script into plain ASCII letters on the phone (ICU, no network): "\u0924\u0941\u092E \u0939\u0940 \u0939\u094B" becomes "tuma hi ho". Used to match
 * songs across scripts and as the always-available fallback text on the display when the original script cannot be drawn.
 */
object IcuLatin {
    private const val ID = "Any-Latin; NFD; [:Nonspacing Mark:] Remove; NFC; Latin-ASCII"
    @Volatile private var tr: Transliterator? = null
    @Volatile private var tried = false

    /** Loads the rules (can take a moment): call from a background thread. Until then [toAscii] returns its input unchanged. */
    fun warm() {
        if (tried) return
        tried = true
        tr = try { Transliterator.getInstance(ID) } catch (e: Throwable) { null }
    }

    fun toAscii(s: String): String {
        val t = tr ?: return s
        return try { synchronized(this) { t.transliterate(s) } } catch (e: Throwable) { s }
    }
}

/**
 * Optional English translation of non-English lyrics, line by line so the time stamps stay valid. Uses MyMemory (https://mymemory.translated.net), a free
 * documented translation API; only the lyric text and the language pair are sent. The free tier allows about 5 000 characters per day without an account,
 * so a song is translated once, cached, and a refusal (daily limit, offline) is reported instead of retried.
 */
object LyricsTranslator {
    class Result(val lines: List<String>?, val reason: String)

    private const val MAX_Q = 450               // MyMemory accepts at most 500 bytes per request
    private const val MAX_TOTAL = 4500          // more than this cannot fit the daily allowance anyway

    fun toEnglish(lines: List<String>): Result {
        val sample = lines.joinToString(" ")
        if (sample.isBlank()) return Result(null, "no text")
        val src = LyricScript.sourceLang(sample)
        val pair = (if (src == "auto") "Autodetect" else src) + "|en"
        val idx = ArrayList<Int>()
        var total = 0
        for (i in lines.indices) if (lines[i].isNotBlank()) { idx.add(i); total += lines[i].length }
        if (idx.isEmpty()) return Result(null, "no text")
        if (total > MAX_TOTAL) return Result(null, "song too long for the free translation service")
        val out = Array(lines.size) { "" }
        var g = 0
        try {
            while (g < idx.size) {
                val group = ArrayList<Int>(); var chars = 0
                while (g < idx.size && (group.isEmpty() || chars + lines[idx[g]].length + 1 <= MAX_Q)) { group.add(idx[g]); chars += lines[idx[g]].length + 1; g++ }
                val q = group.joinToString("\n") { lines[it].replace('\n', ' ') }
                val answer = request(q, pair)
                val parts = answer.split('\n')
                if (parts.size != group.size) return Result(null, "the translation changed the line breaks")
                for (k in group.indices) out[group[k]] = parts[k].trim()
            }
        } catch (e: Exception) {
            return Result(null, e.message ?: e.javaClass.simpleName)
        }
        return Result(out.toList(), "")
    }

    private fun request(q: String, pair: String): String {
        val url = "https://api.mymemory.translated.net/get?q=" + URLEncoder.encode(q, "UTF-8") + "&langpair=" + URLEncoder.encode(pair, "UTF-8")
        var conn: HttpURLConnection? = null
        try {
            conn = URL(url).openConnection() as HttpURLConnection
            conn.connectTimeout = 6000; conn.readTimeout = 10000
            conn.setRequestProperty("User-Agent", "MeowIsland/1.1 (Android TFT lyrics display)")
            val code = conn.responseCode
            val body = (if (code in 200..299) conn.inputStream else conn.errorStream)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            if (code != 200) throw java.io.IOException("translation service answered HTTP $code")
            val o = JSONObject(body)
            val status = o.optInt("responseStatus", 200)
            val text = o.optJSONObject("responseData")?.optString("translatedText", "") ?: ""
            if (o.optBoolean("quotaFinished", false) || status == 429 || text.contains("MYMEMORY WARNING", ignoreCase = true)) throw java.io.IOException("daily translation limit reached")
            if (status != 200 || text.isBlank()) throw java.io.IOException("translation service refused (status $status)")
            return text
        } finally {
            try { conn?.disconnect() } catch (e: Exception) { }
        }
    }
}
