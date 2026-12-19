package com.smartisland.app

import android.app.Activity
import android.app.ActivityManager
import android.content.ComponentCallbacks2
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.StatFs
import android.os.SystemClock
import android.provider.OpenableColumns
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * JS bridge for Meow Coach's on-device model. Everything engine-specific is behind [LlmRuntime]; this class owns the lifecycle:
 *  - the model is loaded on demand and released after 5 idle minutes, 45 s after the app goes to the background, and at once when Android reports
 *    memory pressure (the weights are the biggest single use of RAM in the app, so they are never kept "just in case");
 *  - one worker thread runs load / generate / unload, so they can never overlap;
 *  - reply text is batched (about every 50 ms) before it crosses the bridge, which keeps JS re-renders and wake-ups low.
 * Events go out through IslandModule's emitter like the rest of the app: llmState, llmToken, llmDone, llmImportProgress.
 */
class LocalLlmModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
    override fun getName() = "LocalLlmModule"

    companion object {
        const val CONTEXT_TOKENS = 1536
        private const val IMPORT_REQ = 7731
        private const val IDLE_UNLOAD_MS = 5 * 60 * 1000L
        private const val BACKGROUND_UNLOAD_MS = 45 * 1000L
        private const val FLUSH_MS = 50L
        private const val MB = 1024L * 1024L
        /** Weights ~0.55 GB plus the engine's working set: about 1 GB resident on a 2024 flagship. Refuse to start with less than this free. */
        private const val MIN_AVAIL_MB = 1100L
    }

    private val runtime: LlmRuntime = LlmRuntimes.create(ctx)
    private val worker: ExecutorService = Executors.newSingleThreadExecutor { r -> Thread(r, "meow-llm") }
    private val main = Handler(Looper.getMainLooper())
    private val generating = AtomicBoolean(false)
    private val loading = AtomicBoolean(false)
    @Volatile private var requestId = ""
    @Volatile private var importCancelled = false
    @Volatile private var importPromise: Promise? = null

    // ---------------------------------------------------------------- lifecycle: release memory when it is not needed
    private val idleUnload = Runnable {
        if (generating.get() || loading.get() || !runtime.isLoaded) return@Runnable
        worker.execute { if (!generating.get() && !loading.get()) { runtime.unload(); emitState() } }
    }
    private fun scheduleUnload(delayMs: Long) { main.removeCallbacks(idleUnload); main.postDelayed(idleUnload, delayMs) }
    private fun touch() = scheduleUnload(IDLE_UNLOAD_MS)

    private val life = object : LifecycleEventListener {
        override fun onHostResume() { if (runtime.isLoaded) touch() }
        override fun onHostPause() { if (runtime.isLoaded) scheduleUnload(BACKGROUND_UNLOAD_MS) }
        override fun onHostDestroy() { scheduleUnload(0) }
    }
    private val trim = object : ComponentCallbacks2 {
        @Suppress("DEPRECATION")
        override fun onTrimMemory(level: Int) {
            if (level >= ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW && level < ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN) main.post { scheduleUnload(0) }
        }
        override fun onConfigurationChanged(newConfig: Configuration) { }
        override fun onLowMemory() { main.post { scheduleUnload(0) } }
    }
    private val picker = object : ActivityEventListener {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != IMPORT_REQ) return
            val p = importPromise ?: return
            val uri = data?.data
            if (resultCode != Activity.RESULT_OK || uri == null) { importPromise = null; p.resolve(null); return }
            Thread({ doImport(uri, p) }, "meow-llm-import").start()
        }
        override fun onNewIntent(intent: Intent) { }
    }

    init {
        ctx.addLifecycleEventListener(life)
        ctx.addActivityEventListener(picker)
        ctx.registerComponentCallbacks(trim)
    }

    override fun invalidate() {
        super.invalidate()
        try { ctx.unregisterComponentCallbacks(trim) } catch (_: Exception) { }
        ctx.removeLifecycleEventListener(life)
        ctx.removeActivityEventListener(picker)
        main.removeCallbacks(idleUnload)
        runtime.cancel()
        worker.execute { runtime.unload() }
        worker.shutdown()
    }

    // ---------------------------------------------------------------- status
    private fun memInfo(): ActivityManager.MemoryInfo =
        ActivityManager.MemoryInfo().also { (ctx.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(it) }

    private fun supported(): Boolean = Build.SUPPORTED_64_BIT_ABIS.contains("arm64-v8a") && memInfo().totalMem >= 3500L * MB

    private fun status(): JSONObject {
        val f = LlmModelStore.find(ctx)
        val mi = memInfo()
        return JSONObject().apply {
            put("supported", supported())
            put("modelName", LlmModelStore.DISPLAY_NAME)
            put("modelFile", LlmModelStore.FILE_NAME)
            put("modelPresent", f != null)
            put("modelBytes", f?.length() ?: 0L)
            put("external", f != null && !LlmModelStore.isInternal(ctx, f))
            put("importDir", LlmModelStore.externalDir(ctx)?.absolutePath ?: "")
            put("loaded", runtime.isLoaded)
            put("loading", loading.get())
            put("generating", generating.get())
            put("runtime", runtime.id)
            put("runtimeVersion", runtime.version)
            put("contextTokens", CONTEXT_TOKENS)
            put("ramTotalMb", mi.totalMem / MB)
            put("ramAvailMb", mi.availMem / MB)
        }
    }

    private fun emitState() = IslandModule.emit("llmState", mapOf(
        "loaded" to runtime.isLoaded, "loading" to loading.get(), "generating" to generating.get(), "modelPresent" to (LlmModelStore.find(ctx) != null)))

    @ReactMethod fun llmStatus(p: Promise) { try { p.resolve(status().toString()) } catch (e: Throwable) { p.reject("STATUS_FAILED", e.message ?: "status failed") } }

    // ---------------------------------------------------------------- load / unload
    @ReactMethod fun llmLoad(p: Promise) {
        if (runtime.isLoaded) { touch(); p.resolve(status().toString()); return }
        if (!loading.compareAndSet(false, true)) { p.reject("BUSY", "The model is already starting."); return }
        emitState()
        worker.execute {
            var err: LlmError? = null
            try {
                val f = LlmModelStore.find(ctx) ?: throw LlmError("NO_MODEL", "The model file has not been added yet.")
                val avail = memInfo().availMem / MB
                if (avail < MIN_AVAIL_MB) throw LlmError("LOW_MEMORY", "Only $avail MB of memory is free. Close a few apps and try again.")
                runtime.load(f.absolutePath, LlmLoadConfig(maxTokens = CONTEXT_TOKENS, maxTopK = 40))
                touch()
            } catch (e: LlmError) { err = e }
            catch (t: Throwable) { err = LlmError("LOAD_FAILED", "Could not start the model: " + LlmModelStore.friendly(t)) }
            loading.set(false)
            emitState()
            val e = err
            if (e == null) p.resolve(status().toString()) else p.reject(e.code, e.message)
        }
    }

    @ReactMethod fun llmUnload(p: Promise) {
        if (generating.get() || loading.get()) { p.resolve(false); return }
        worker.execute { runtime.unload(); emitState(); p.resolve(true) }
    }

    // ---------------------------------------------------------------- generate / cancel
    /** Returns at once; the reply arrives as llmToken events and ends with one llmDone ({id, status: done|cancelled|error, error, ms, chars}). */
    @ReactMethod fun llmGenerate(id: String, prompt: String, optionsJson: String, p: Promise) {
        if (!runtime.isLoaded) { p.reject("NOT_LOADED", "The model is not loaded."); return }
        if (!generating.compareAndSet(false, true)) { p.reject("BUSY", "Still answering the last message."); return }
        requestId = id
        main.removeCallbacks(idleUnload)
        p.resolve(true)
        worker.execute {
            val t0 = SystemClock.elapsedRealtime()
            val buf = StringBuilder()
            var chars = 0
            var lastFlush = 0L
            var status = "done"
            var error = ""
            fun flush() {
                val text = synchronized(buf) { val s = buf.toString(); buf.setLength(0); s }
                if (text.isNotEmpty()) IslandModule.emit("llmToken", mapOf("id" to id, "text" to text))
                lastFlush = SystemClock.elapsedRealtime()
            }
            try {
                val o = try { JSONObject(optionsJson) } catch (_: Exception) { JSONObject() }
                val params = LlmGenParams(o.optDouble("temperature", 0.7).toFloat(), o.optInt("topK", 40), o.optDouble("topP", 0.95).toFloat(), (System.nanoTime() and 0x7fffffffL).toInt())
                val r = runtime.generate(prompt, params, LlmSink { d ->
                    synchronized(buf) { buf.append(d); chars += d.length }
                    if (SystemClock.elapsedRealtime() - lastFlush >= FLUSH_MS) flush()
                })
                if (r == LlmResult.CANCELLED) status = "cancelled"
            } catch (t: Throwable) {
                status = "error"; error = LlmModelStore.friendly(t)
            }
            flush()
            generating.set(false)
            IslandModule.emit("llmDone", mapOf("id" to id, "status" to status, "error" to error, "ms" to (SystemClock.elapsedRealtime() - t0).toDouble(), "chars" to chars.toDouble()))
            emitState()
            main.post { touch() }
        }
    }

    @ReactMethod fun llmCancel(id: String) { if (id == requestId && generating.get()) runtime.cancel() }

    // ---------------------------------------------------------------- model file: add, remove
    @ReactMethod fun llmImportModel(p: Promise) {
        val act = currentActivity
        if (act == null) { p.reject("NO_ACTIVITY", "No screen is available to pick a file."); return }
        if (generating.get() || loading.get()) { p.reject("BUSY", "Wait for the current reply to finish first."); return }
        if (importPromise != null) { p.reject("BUSY", "A model import is already running."); return }
        importPromise = p
        importCancelled = false
        try {
            act.startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply { addCategory(Intent.CATEGORY_OPENABLE); type = "*/*" }, IMPORT_REQ)
        } catch (e: Exception) { importPromise = null; p.reject("PICK_FAILED", "Could not open the file picker: " + (e.message ?: "")) }
    }

    @ReactMethod fun llmCancelImport() { importCancelled = true }

    private fun readFully(input: InputStream, b: ByteArray): Int {
        var n = 0
        while (n < b.size) { val r = input.read(b, n, b.size - n); if (r < 0) break; n += r }
        return n
    }

    private fun doImport(uri: Uri, p: Promise) {
        var tmp: File? = null
        try {
            var total = -1L
            ctx.contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use { c -> if (c.moveToFirst() && !c.isNull(0)) total = c.getLong(0) }
            if (total in 0 until LlmModelStore.MIN_BYTES) throw LlmError("BAD_MODEL", "That file is only ${total / 1024} KB. The model is about 530 MB (${LlmModelStore.FILE_NAME}).")
            val dest = LlmModelStore.internalFile(ctx)
            val dir = dest.parentFile ?: throw LlmError("WRITE_FAILED", "No storage folder.")
            val need = if (total > 0) total else LlmModelStore.EXPECTED_BYTES
            val free = StatFs(dir.path).availableBytes + (if (dest.exists()) dest.length() else 0L)
            if (free < need + 64 * MB) throw LlmError("NO_SPACE", "Not enough free storage: the model needs about ${need / MB} MB.")
            val part = File(dir, LlmModelStore.FILE_NAME + ".part").also { tmp = it }
            val input = ctx.contentResolver.openInputStream(uri) ?: throw LlmError("READ_FAILED", "Could not open that file.")
            input.use { ins ->
                val head = ByteArray(16)
                val n = readFully(ins, head)
                if (LlmModelStore.sniff(head, n) == LlmModelStore.Format.LITERTLM)
                    throw LlmError("WRONG_FORMAT", "That is the .litertlm version of the model. This build needs the MediaPipe version: ${LlmModelStore.FILE_NAME}.")
                FileOutputStream(part).use { out ->
                    out.write(head, 0, n)
                    var done = n.toLong()
                    var lastEmit = 0L
                    val buf = ByteArray(1 shl 20)
                    while (true) {
                        if (importCancelled) throw LlmError("CANCELLED", "Import cancelled.")
                        val r = ins.read(buf)
                        if (r < 0) break
                        out.write(buf, 0, r)
                        done += r
                        val now = SystemClock.elapsedRealtime()
                        if (now - lastEmit >= 250) { lastEmit = now; IslandModule.emit("llmImportProgress", mapOf("done" to done.toDouble(), "total" to total.toDouble())) }
                    }
                    out.fd.sync()
                }
            }
            if (part.length() < LlmModelStore.MIN_BYTES) throw LlmError("BAD_MODEL", "The copied file is too small to be the model. Was the download complete?")
            worker.submit { runtime.unload() }.get()          // release the old weights before replacing the file
            if (dest.exists() && !dest.delete()) throw LlmError("WRITE_FAILED", "Could not replace the old model file.")
            if (!part.renameTo(dest)) throw LlmError("WRITE_FAILED", "Could not save the model file.")
            importPromise = null
            emitState()
            p.resolve(status().toString())
        } catch (e: LlmError) {
            tmp?.delete(); importPromise = null
            if (e.code == "CANCELLED") p.resolve(null) else p.reject(e.code, e.message)
        } catch (t: Throwable) {
            tmp?.delete(); importPromise = null
            p.reject("IMPORT_FAILED", "Could not add the model: " + LlmModelStore.friendly(t))
        }
    }

    /** Removes the copy this app made (about 530 MB). A file pushed with adb into the app's external folder is left alone: it is the user's. */
    @ReactMethod fun llmDeleteModel(p: Promise) {
        if (generating.get() || loading.get()) { p.reject("BUSY", "Wait for the current reply to finish first."); return }
        worker.execute {
            try {
                runtime.unload()
                val f = LlmModelStore.internalFile(ctx)
                if (f.exists() && !f.delete()) throw LlmError("DELETE_FAILED", "Could not delete the model file.")
                File(f.parentFile, f.name + ".part").delete()
                emitState()
                p.resolve(status().toString())
            } catch (e: LlmError) { p.reject(e.code, e.message) }
            catch (t: Throwable) { p.reject("DELETE_FAILED", LlmModelStore.friendly(t)) }
        }
    }
}
