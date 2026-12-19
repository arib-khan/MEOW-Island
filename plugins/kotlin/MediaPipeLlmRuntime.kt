package com.smartisland.app

import android.content.Context
import com.google.mediapipe.tasks.genai.llminference.LlmInference
import com.google.mediapipe.tasks.genai.llminference.LlmInferenceSession
import java.util.concurrent.CancellationException
import java.util.concurrent.ExecutionException

/**
 * [LlmRuntime] on MediaPipe's LLM Inference API (com.google.mediapipe:tasks-genai, a Java library) running a `.task` bundle such as
 * gemma3-1b-it-int4.task. CPU backend: on phones this size its decode speed is close to the GPU's, it uses less memory and it avoids GPU drivers.
 *
 * One [LlmInference] (the weights) stays loaded while the chat is in use. Every reply gets its own short-lived [LlmInferenceSession]: the prompt
 * already carries the (trimmed) history, so no KV cache has to be kept between replies and nothing can drift out of sync after a cancelled reply.
 */
class MediaPipeLlmRuntime(private val ctx: Context) : LlmRuntime {
    override val id = "mediapipe-tasks-genai"
    override val version = TASKS_GENAI_VERSION

    @Volatile private var engine: LlmInference? = null
    @Volatile private var active: LlmInferenceSession? = null
    @Volatile private var stopRequested = false

    override val isLoaded: Boolean get() = engine != null

    override fun load(modelPath: String, cfg: LlmLoadConfig) {
        unload()
        val options = LlmInference.LlmInferenceOptions.builder()
            .setModelPath(modelPath)
            .setMaxTokens(cfg.maxTokens)
            .setMaxTopK(cfg.maxTopK)
            .setPreferredBackend(LlmInference.Backend.CPU)
            .build()
        engine = LlmInference.createFromOptions(ctx, options)
    }

    override fun generate(prompt: String, params: LlmGenParams, sink: LlmSink): LlmResult {
        val llm = engine ?: throw LlmError("NOT_LOADED", "The model is not loaded.")
        stopRequested = false
        val sessionOptions = LlmInferenceSession.LlmInferenceSessionOptions.builder()
            .setTopK(params.topK)
            .setTopP(params.topP)
            .setTemperature(params.temperature)
            .setRandomSeed(params.seed)
            .build()
        val session = LlmInferenceSession.createFromOptions(llm, sessionOptions)
        active = session
        try {
            session.addQueryChunk(prompt)
            try {
                // Streams the NEW text of each step to the listener; get() waits for the end of the reply.
                session.generateResponseAsync { partial, _ -> if (!stopRequested && !partial.isNullOrEmpty()) sink.onText(partial) }.get()
            } catch (e: CancellationException) {
                return LlmResult.CANCELLED
            } catch (e: ExecutionException) {
                if (stopRequested) return LlmResult.CANCELLED
                throw e.cause ?: e
            }
            return if (stopRequested) LlmResult.CANCELLED else LlmResult.DONE
        } finally {
            active = null
            try { session.close() } catch (_: Throwable) { }
        }
    }

    override fun cancel() {
        stopRequested = true
        try { active?.cancelGenerateResponseAsync() } catch (_: Throwable) { }
    }

    override fun unload() {
        val e = engine
        engine = null
        try { e?.close() } catch (_: Throwable) { }
    }

    companion object {
        /** Keep in step with the dependency that plugins/withIsland.js adds to android/app/build.gradle. */
        const val TASKS_GENAI_VERSION = "0.10.27"
    }
}
