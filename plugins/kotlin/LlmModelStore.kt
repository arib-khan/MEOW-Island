package com.smartisland.app

import android.content.Context
import java.io.File

/**
 * Where the on-device model file lives and how to tell a usable file from a wrong one. The model is NOT in the APK (about 530 MB, and Gemma's licence
 * has to be accepted by whoever downloads it): the user adds it once, either with the file picker (copied into app-private storage) or by pushing it to
 * the app's external files folder with adb (used in place, no copy).
 */
object LlmModelStore {
    const val FILE_NAME = "gemma3-1b-it-int4.task"
    const val DISPLAY_NAME = "Gemma 3 1B Instruct (INT4)"
    const val EXPECTED_BYTES = 560L * 1024 * 1024      // the real file is about 529 MB
    const val MIN_BYTES = 100L * 1024 * 1024           // anything smaller is a partial or wrong download

    enum class Format { TASK_OR_OTHER, LITERTLM }

    /** Only the one mistake that is easy to make is detected: Hugging Face also offers the same model as .litertlm, which MediaPipe cannot open. */
    fun sniff(head: ByteArray, n: Int): Format =
        if (n >= 8 && String(head, 0, 8, Charsets.US_ASCII) == "LITERTLM") Format.LITERTLM else Format.TASK_OR_OTHER

    fun usable(f: File): Boolean = f.isFile && f.length() >= MIN_BYTES

    fun internalFile(ctx: Context): File = File(File(ctx.filesDir, "models").apply { mkdirs() }, FILE_NAME)

    /** /sdcard/Android/data/<package>/files/models : writable from a computer with `adb push`, and removed with the app. */
    fun externalDir(ctx: Context): File? = ctx.getExternalFilesDir(null)?.let { File(it, "models").apply { mkdirs() } }

    fun find(ctx: Context): File? {
        val a = internalFile(ctx)
        if (usable(a)) return a
        val dir = externalDir(ctx) ?: return null
        val b = File(dir, FILE_NAME)
        if (usable(b)) return b
        return dir.listFiles()?.firstOrNull { it.name.endsWith(".task", true) && it.name.contains("gemma3", true) && it.name.contains("1b", true) && usable(it) }
    }

    fun isInternal(ctx: Context, f: File): Boolean = f.absolutePath.startsWith(ctx.filesDir.absolutePath)

    /** Turns a runtime exception into one sentence a person can act on. */
    fun friendly(t: Throwable): String {
        val m = (t.message ?: "").trim()
        return when {
            t is OutOfMemoryError -> "The phone ran out of memory. Close some apps and try again."
            Regex("max.?tokens|too long|exceed|context", RegexOption.IGNORE_CASE).containsMatchIn(m) -> "That conversation got too long for the on-device model. Clear the chat and try again."
            m.isNotEmpty() -> m
            else -> t.javaClass.simpleName
        }
    }
}
