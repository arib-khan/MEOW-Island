package com.smartisland.app

import java.text.Normalizer
import java.util.Locale

/**
 * Lyrics, without any Android or network code (unit-tested on a desktop): parsing synchronised LRC text, picking the line for a
 * playback position, normalising multilingual text, matching a search answer to the track that is actually playing, and falling
 * back between providers. Only text that carries real timestamps counts as synchronised; plain text is reported separately and is
 * never presented as if it were in time.
 */
object Lrc {
    class Line(val ms: Long, val text: String)

    private val TS = Regex("""\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?]""")
    private val META = Regex("""^\[[A-Za-z]{2,}:.*]$""")           // [ar:..] [ti:..] [by:..] and friends: not lyrics

    /** Lines sorted by time. Empty when the text has fewer than two timestamped lines (= not synchronised). */
    fun parse(text: String?): List<Line> {
        if (text.isNullOrBlank()) return emptyList()
        val out = ArrayList<Line>()
        for (raw in text.lines()) {
            val line = raw.trim()
            if (line.isEmpty() || META.matches(line)) continue
            val stamps = TS.findAll(line).toList()
            if (stamps.isEmpty()) continue
            val body = line.substring(stamps.last().range.last + 1).trim()
            for (m in stamps) {
                val min = m.groupValues[1].toLong(); val sec = m.groupValues[2].toLong()
                val frac = m.groupValues[3]
                val ms = when (frac.length) { 0 -> 0L; 1 -> frac.toLong() * 100; 2 -> frac.toLong() * 10; else -> frac.take(3).toLong() }
                out.add(Line(min * 60_000L + sec * 1000L + ms, body))
            }
        }
        out.sortBy { it.ms }
        return if (out.size >= 2) out else emptyList()
    }

    /** Index of the line that is current at [posMs] (the last one whose time has come), or -1 before the first line. */
    fun indexAt(lines: List<Line>, posMs: Long): Int {
        var lo = 0; var hi = lines.size - 1; var ans = -1
        while (lo <= hi) { val mid = (lo + hi) ushr 1; if (lines[mid].ms <= posMs) { ans = mid; lo = mid + 1 } else hi = mid - 1 }
        return ans
    }

    /** Milliseconds until the next line starts (at least 1), or -1 when the current line is the last one. Lets the phone change the line exactly on time. */
    fun msUntilNext(lines: List<Line>, posMs: Long): Long {
        val i = indexAt(lines, posMs) + 1
        return if (i < lines.size) (lines[i].ms - posMs).coerceAtLeast(1L) else -1L
    }

    /** How far into the current line the song is, 0..1, for the highlight that sweeps across it. A line is counted as sung within [maxSpanMs] at most (the gap to the next line often holds an instrumental). */
    fun lineFraction(lines: List<Line>, posMs: Long, maxSpanMs: Long = 6000L): Float {
        val i = indexAt(lines, posMs)
        if (i < 0) return 0f
        val start = lines[i].ms
        val gap = if (i + 1 < lines.size) lines[i + 1].ms - start else maxSpanMs
        val span = minOf(gap, maxSpanMs).coerceAtLeast(1L)
        return ((posMs - start).toFloat() / span).coerceIn(0f, 1f)
    }

    /** Non-blank text of a neighbouring line (instrumental gaps are skipped), or "". */
    fun neighbour(lines: List<Line>, idx: Int, dir: Int): String {
        var i = idx + dir
        while (i >= 0 && i < lines.size) { if (lines[i].text.isNotBlank()) return lines[i].text; i += dir }
        return ""
    }
}

/** What a lyrics source answered for one track. [plain] is only ever shown without claiming it is in time. */
class LyricsResult(
    val state: Int,
    val synced: List<Lrc.Line> = emptyList(),
    val plain: List<String> = emptyList(),
    val detail: String = "",
    val provider: String = ""
) {
    val hasLyrics: Boolean get() = synced.isNotEmpty() || plain.isNotEmpty()
}

/** Everything a provider may use to identify a track. Providers must only send what they are documented to accept. */
class LyricsQuery(val title: String, val artist: String = "", val album: String = "", val durationSec: Int = 0)

/**
 * A lyrics source. Implementations must be legitimate, documented services with their own terms; nothing here scrapes a player
 * or bypasses access control. Android's media session carries no lyrics, and Spotify has no public lyrics API.
 * [fetch] blocks: call it from a background thread.
 */
interface LyricsProvider {
    val name: String
    /** True when this source can return time-synchronised lyrics. Plain-only sources are skipped once a plain answer exists. */
    val supportsSynced: Boolean
    fun fetch(query: LyricsQuery): LyricsResult
}

/**
 * Turns a provider's plain lyrics into display lines. HTML from web APIs is reduced to text, entities are decoded, and section
 * labels ("[Verse 1]", "Chorus:") are dropped. Unicode is never transliterated or simplified: Devanagari, Arabic, Urdu, Korean,
 * Japanese and every other script pass through unchanged.
 */
object PlainLyrics {
    private val TAGS = Regex("(?is)<[^>]+>")
    private val SECTION = Regex(
        "^\\s*[\\[【(]\\s*(verse|chorus|bridge|intro|outro|hook|pre[- ]?chorus|refrain|instrumental|interlude|spoken|translation)\\b.*[\\]】)]\\s*$",
        RegexOption.IGNORE_CASE
    )
    private val SECTION_TEXT = Regex(
        "^\\s*(verse|chorus|bridge|intro|outro|hook|pre[- ]?chorus|refrain)\\s*(\\d+)?\\s*:?\\s*$",
        RegexOption.IGNORE_CASE
    )
    private val INLINE_SECTION = Regex(
        "(?i)\\[\\s*(verse|chorus|bridge|intro|outro|hook|pre[- ]?chorus|refrain|instrumental|interlude)\\b[^\\]]*\\]"
    )
    /** Credit/annotation tags such as [Jungkook] or [version romanisée]: metadata, not a lyric line. */
    private val TAG_LINE = Regex("^\\[[^\\]]{1,48}\\]$")
    private val ENTITY = Regex("&(#x?[0-9a-fA-F]{1,6}|[a-zA-Z]{2,8});")

    fun split(text: String?): List<String> {
        if (text.isNullOrBlank()) return emptyList()
        var t = text.replace("\r\n", "\n").replace('\r', '\n')
        t = t.replace(Regex("(?i)<br\\s*/?>"), "\n")
        t = TAGS.replace(t, " ")
        t = INLINE_SECTION.replace(t, "\n")
        t = decode(t)
        val out = ArrayList<String>()
        for (raw in t.split('\n')) {
            val line = raw.replace('\u00A0', ' ').replace(Regex("\\s+"), " ").trim()
            if (line.isEmpty()) continue
            if (SECTION.matches(line) || SECTION_TEXT.matches(line) || TAG_LINE.matches(line)) continue
            if (line == "..." || line == "\u2026" || line.all { it == '\u266A' || it == ' ' }) continue
            out.add(line)
            if (out.size >= 500) break
        }
        return if (out.size >= 2) out else emptyList()          // one line is a fragment, not lyrics
    }

    private fun decode(s: String): String {
        val named = mapOf("amp" to "&", "lt" to "<", "gt" to ">", "quot" to "\"", "apos" to "'", "nbsp" to " ")
        return ENTITY.replace(s) { m ->
            val e = m.groupValues[1]
            if (e.startsWith("#x") || e.startsWith("#X")) {
                e.substring(2).toIntOrNull(16)?.let { cp -> codePoint(cp) } ?: m.value
            } else if (e.startsWith("#")) {
                e.substring(1).toIntOrNull()?.let { cp -> codePoint(cp) } ?: m.value
            } else named[e.lowercase(Locale.ROOT)] ?: m.value
        }
    }

    private fun codePoint(cp: Int): String = try {
        if (cp <= 0 || cp > 0x10FFFF || cp in 0xD800..0xDFFF) "" else String(Character.toChars(cp))
    } catch (e: Exception) { "" }
}

/** Transliteration hook. The app installs one that turns any script into plain ASCII letters (ICU); without it text passes through unchanged. */
object LyricsLatin {
    @Volatile var hook: ((String) -> String)? = null
    fun toAscii(s: String): String {
        val h = hook ?: return s
        return try { h(s) } catch (e: Exception) { s }
    }
}

/** Which writing system a text uses. The TFT's own fonts are ASCII only, so anything else has to be drawn by the phone (LyricBandRenderer). */
object LyricScript {
    /** A letter or digit outside Latin (Devanagari, Arabic/Urdu, CJK, Hangul, Cyrillic, Thai, ...). Accented Latin letters are not counted. */
    fun isNonLatin(ch: Char): Boolean = ch.code > 0x2FF && Character.isLetterOrDigit(ch)

    fun needsMask(vararg texts: String): Boolean {
        for (t in texts) for (ch in t) if (isNonLatin(ch)) return true
        return false
    }

    /** Share (0..1) of the letters that are outside Latin. */
    fun nonLatinShare(s: String): Double {
        var letters = 0; var non = 0
        for (ch in s) if (Character.isLetter(ch)) { letters++; if (ch.code > 0x24F) non++ }
        return if (letters == 0) 0.0 else non.toDouble() / letters
    }

    /** ISO code of the dominant non-Latin script (what a translation service needs as the source language), or "auto". */
    fun sourceLang(s: String): String {
        var dev = 0; var ara = 0; var kana = 0; var han = 0; var hang = 0; var cyr = 0; var thai = 0
        var tam = 0; var tel = 0; var ben = 0; var guj = 0; var pan = 0; var kan = 0; var mal = 0
        for (ch in s) {
            when (ch.code) {
                in 0x0900..0x097F -> dev++
                in 0x0600..0x06FF, in 0x0750..0x077F, in 0xFB50..0xFDFF, in 0xFE70..0xFEFF -> ara++
                in 0x3040..0x30FF -> kana++
                in 0x4E00..0x9FFF -> han++
                in 0xAC00..0xD7AF, in 0x1100..0x11FF -> hang++
                in 0x0400..0x04FF -> cyr++
                in 0x0E00..0x0E7F -> thai++
                in 0x0B80..0x0BFF -> tam++
                in 0x0C00..0x0C7F -> tel++
                in 0x0980..0x09FF -> ben++
                in 0x0A80..0x0AFF -> guj++
                in 0x0A00..0x0A7F -> pan++
                in 0x0C80..0x0CFF -> kan++
                in 0x0D00..0x0D7F -> mal++
                else -> { }
            }
        }
        val counts = listOf("hi" to dev, "ur" to ara, "ja" to (kana + if (kana > 0) han else 0), "zh" to (if (kana == 0) han else 0), "ko" to hang, "ru" to cyr,
            "th" to thai, "ta" to tam, "te" to tel, "bn" to ben, "gu" to guj, "pa" to pan, "kn" to kan, "ml" to mal)
        var best = "auto"; var n = 0
        for (c in counts) if (c.second > n) { best = c.first; n = c.second }
        return best
    }
}

/**
 * Decides whether a provider's search result is really the track that is playing. Title, artist, album and length all count, and
 * versions that the playing track does not mention (live, remix, cover, acoustic, karaoke, sped up, ...) are rejected outright, so
 * a remix never shows the original's lyrics (or the other way round).
 */
object LyricsMatcher {
    class Candidate(
        val title: String,
        val artist: String = "",
        val album: String = "",
        val durationSec: Int = 0,
        val synced: String = "",
        val plain: String = "",
        val instrumental: Boolean = false
    )

    private val HARD_VERSIONS = listOf(
        "remix", "rmx", "live", "acoustic", "unplugged", "cover", "karaoke", "instrumental", "demo", "nightcore",
        "sped up", "slowed", "reverb", "8d", "mashup", "medley", "reprise", "extended", "radio edit", "orchestral",
        "piano version", "lullaby", "female version", "male version", "duet", "solo version", "tribute", "parody"
    )

    /** Lowercase + composition-preserving normal form. Combining marks are KEPT: Devanagari matras and Arabic harakat matter. */
    fun fold(s: String): String {
        if (s.isBlank()) return ""
        val n = Normalizer.normalize(s, Normalizer.Form.NFC).lowercase(Locale.ROOT)
        return n.replace('\u2018', '\'').replace('\u2019', '\'').replace('\u201C', '"').replace('\u201D', '"')
            .replace(Regex("[^\\p{L}\\p{N}\\p{M}]+"), " ").trim()
    }

    /** Title with bracketed extras and " - ..." decorations removed, for comparison. Version words are checked separately. */
    fun baseTitle(s: String): String {
        val t = s.replace(Regex("\\s*[\\[(（【].*?[\\])）】]"), " ")
            .replace(Regex("\\s+-\\s+.*$"), " ")
            .replace(Regex("(?i)\\s+(feat\\.?|ft\\.?|featuring)\\s+.*$"), " ")
            .replace(Regex("\\s+"), " ").trim()
        return t.ifEmpty { s.trim() }
    }

    fun versionTokens(s: String): Set<String> {
        val f = " ${fold(s)} "
        val out = LinkedHashSet<String>()
        for (v in HARD_VERSIONS) if (f.contains(" $v ") || f.contains("($v") || f.contains("[$v")) out.add(v)
        return out
    }

    fun hasHardVersion(s: String): Boolean = versionTokens(s).isNotEmpty()

    /** True when the candidate's version markers are exactly the ones the playing title asks for. */
    fun versionCompatible(queryTitle: String, candidateTitle: String): Boolean {
        val q = versionTokens(queryTitle)
        val c = versionTokens(candidateTitle)
        if (!c.containsAll(q)) return false                      // playing "Song (Live)", candidate is the studio take
        return c.isEmpty() || q.isNotEmpty()                     // playing the studio take, candidate is a live/remix take
    }

    private fun tokens(s: String): Set<String> = fold(s).split(' ').filter { it.isNotEmpty() }.toSet()

    private fun bigrams(s: String): Set<String> {
        val f = fold(s).replace(" ", "")
        if (f.length < 2) return if (f.isEmpty()) emptySet() else setOf(f)
        val out = LinkedHashSet<String>()
        for (i in 0 until f.length - 1) out.add(f.substring(i, i + 2))
        return out
    }

    /** 0..1 text similarity: token Jaccard, with character bigrams for scripts that do not separate words with spaces. */
    fun similarity(a: String, b: String): Double {
        val fa = fold(a); val fb = fold(b)
        if (fa.isEmpty() || fb.isEmpty()) return 0.0
        if (fa == fb) return 1.0
        val ta = tokens(fa); val tb = tokens(fb)
        val inter = ta.intersect(tb).size.toDouble()
        val jaccard = if (ta.isEmpty() || tb.isEmpty()) 0.0 else inter / (ta.size + tb.size - inter)
        val ba = bigrams(fa); val bb = bigrams(fb)
        val bi = ba.intersect(bb).size.toDouble()
        val dice = if (ba.isEmpty() || bb.isEmpty()) 0.0 else 2.0 * bi / (ba.size + bb.size)
        return maxOf(jaccard, dice)
    }

    private fun splitArtists(s: String): List<String> =
        fold(s).split(Regex("\\s*(?:,|&|;|\\bfeat\\b|\\bft\\b|\\bx\\b|\\band\\b)\\s*")).map { it.trim() }.filter { it.isNotEmpty() }

    private fun skeleton(s: String): String {
        val a = fold(LyricsLatin.toAscii(s)).replace(" ", "")
        val sb = StringBuilder()
        for (ch in a) {
            if ("aeiouy".indexOf(ch) >= 0) continue
            if (sb.isNotEmpty() && sb[sb.length - 1] == ch) continue
            sb.append(ch)
        }
        return sb.toString()
    }

    /** True when exactly one of the two texts is in a non-Latin script (e.g. the player says "तुम ही हो", the lyrics database says "Tum Hi Ho"). */
    fun scriptsDiffer(a: String, b: String): Boolean = LyricScript.needsMask(a) != LyricScript.needsMask(b)

    /** Similarity that also works across scripts: both texts are transliterated to Latin letters and compared (plain and as a vowel-less skeleton, since romanisations disagree on vowels). */
    fun textSim(a: String, b: String): Double {
        val direct = similarity(a, b)
        if (!LyricScript.needsMask(a) && !LyricScript.needsMask(b)) return direct
        val viaLatin = similarity(LyricsLatin.toAscii(a), LyricsLatin.toAscii(b))
        val sa = skeleton(a); val sb = skeleton(b)
        val viaSkeleton = if (sa.length >= 2 && sb.length >= 2) similarity(sa, sb) * 0.92 else 0.0
        return maxOf(direct, viaLatin * 0.97, viaSkeleton)
    }

    /** Largest length difference (seconds) at which a candidate's time stamps still belong to the playing recording. A radio edit or a different master shifts every line. */
    const val SYNC_TOLERANCE_SEC = 6

    /** Difference in seconds, or -1 when either length is unknown. */
    fun durationGap(querySec: Int, candidateSec: Int): Int = if (querySec <= 0 || candidateSec <= 0) -1 else Math.abs(querySec - candidateSec)

    /** True when the candidate has time stamps AND they can be trusted for the playing recording (length unknown on either side counts as plausible). */
    fun syncedUsable(q: LyricsQuery, c: Candidate): Boolean {
        if (c.synced.isBlank()) return false
        val g = durationGap(q.durationSec, c.durationSec)
        return g < 0 || g <= SYNC_TOLERANCE_SEC
    }

    fun artistScore(queryArtist: String, candidateArtist: String): Double {
        if (queryArtist.isBlank()) return 1.0
        if (candidateArtist.isBlank()) return 0.0
        val q = splitArtists(queryArtist); val c = splitArtists(candidateArtist)
        if (q.isEmpty() || c.isEmpty()) return 0.0
        if (q.any { it in c } || c.any { it in q }) return 1.0
        var best = 0.0
        for (a in q) for (b in c) best = maxOf(best, textSim(a, b))
        return best
    }

    fun durationScore(querySec: Int, candidateSec: Int): Double {
        if (querySec <= 0 || candidateSec <= 0) return 0.5
        val gap = Math.abs(querySec - candidateSec)
        return when {
            gap <= 3 -> 1.0
            gap >= 90 -> 0.0
            else -> 1.0 - (gap - 3) / 87.0
        }
    }

    /** Combined match score. Returns -1 when the version markers or the title make the candidate unusable. */
    fun score(q: LyricsQuery, c: Candidate): Double {
        if (!versionCompatible(q.title, c.title)) return -1.0
        if (c.instrumental && !versionTokens(q.title).contains("instrumental")) return -1.0
        val title = textSim(baseTitle(q.title), baseTitle(c.title))
        val artist = artistScore(q.artist, c.artist)
        val album = if (q.album.isBlank() || c.album.isBlank()) 0.5 else similarity(baseTitle(q.album), baseTitle(c.album))
        val dur = durationScore(q.durationSec, c.durationSec)
        var s = 0.58 * title + 0.24 * artist + 0.08 * album + 0.10 * dur
        if (c.synced.isNotBlank()) s += 0.02
        val gap = durationGap(q.durationSec, c.durationSec)
        if (c.synced.isNotBlank() && gap > SYNC_TOLERANCE_SEC) s -= 0.20      // time stamps of another recording: only worth using as plain text
        else if (gap in 0..2) s += 0.05                                       // same recording: prefer it over a similarly named one
        return s
    }

    /** Best candidate that really is this track, or null. Requires a good title match and, when known, a plausible artist. Across scripts the length has to agree too. */
    fun pick(q: LyricsQuery, candidates: List<Candidate>): Candidate? {
        var best: Candidate? = null
        var bestScore = 0.0
        for (c in candidates) {
            val gap = durationGap(q.durationSec, c.durationSec)
            val cross = scriptsDiffer(q.title, c.title) || (q.artist.isNotBlank() && c.artist.isNotBlank() && scriptsDiffer(q.artist, c.artist))
            val tSim = textSim(baseTitle(q.title), baseTitle(c.title))
            val minTitle = if (cross) 0.5 else if (q.artist.isBlank()) 0.72 else 0.55
            if (tSim < minTitle) continue
            if (q.artist.isNotBlank() && artistScore(q.artist, c.artist) < 0.30 && !(cross && gap in 0..3)) continue
            if (cross && tSim < 0.8 && gap !in 0..4) continue
            // a two-minute difference is not the same recording even when the title and artist match (extended/live edits)
            if (gap > 120) continue
            val s = score(q, c)
            if (s < 0.58) continue
            if (s > bestScore) { best = c; bestScore = s }
        }
        return best
    }
}

/**
 * Reading pagination for plain (untimed) lyrics: a three-line window that advances one line every [stepMs] of playback. This is
 * not synchronisation and is never flagged as such; it only keeps a long text readable on the three-line display.
 */
object PlainPager {
    class Window(val idx: Int, val prev: String, val cur: String, val next: String)

    fun at(lines: List<String>, posMs: Long, stepMs: Long = 6000L): Window {
        if (lines.isEmpty()) return Window(-1, "", "", "")
        val step = if (stepMs > 0) stepMs else 6000L
        val i = (posMs.coerceAtLeast(0L) / step).toInt().coerceIn(0, lines.size - 1)
        return Window(i, if (i > 0) lines[i - 1] else "", lines[i], if (i + 1 < lines.size) lines[i + 1] else "")
    }
}

/**
 * Tries every configured source in order. A synced answer wins at once; a plain answer is remembered and a later provider may still
 * supply a synced version. Only when no source answered at all and at least one failed on the network is the result OFFLINE.
 */
class LyricsService(private val providers: List<LyricsProvider>) {
    fun fetch(query: LyricsQuery): LyricsResult {
        if (query.title.isBlank()) return LyricsResult(DeviceProtocol.LY_UNAVAILABLE, detail = "no title")
        var plain: LyricsResult? = null
        var reached = false
        var networkError = false
        var detail = "no match"
        for (p in providers) {
            if (plain != null && !p.supportsSynced) continue
            val r = try { p.fetch(query) } catch (e: Exception) {
                LyricsResult(DeviceProtocol.LY_OFFLINE, detail = "error: " + e.javaClass.simpleName)
            }
            when (r.state) {
                DeviceProtocol.LY_AVAILABLE -> return r
                DeviceProtocol.LY_UNSYNCED -> { reached = true; if (plain == null) plain = r }
                DeviceProtocol.LY_OFFLINE -> { networkError = true; if (r.detail.isNotBlank()) detail = r.detail }
                else -> { reached = true; if (r.detail.isNotBlank()) detail = r.detail }
            }
        }
        plain?.let { return it }
        return if (!reached && networkError) LyricsResult(DeviceProtocol.LY_OFFLINE, detail = detail)
        else LyricsResult(DeviceProtocol.LY_UNAVAILABLE, detail = detail)
    }
}
