package com.smartisland.app

import android.content.Context

/** How one generation ended. Failures are thrown, not returned. */
enum class LlmResult { DONE, CANCELLED }

/** maxTokens is the whole context window (prompt + reply). */
data class LlmLoadConfig(val maxTokens: Int, val maxTopK: Int)
data class LlmGenParams(val temperature: Float, val topK: Int, val topP: Float, val seed: Int)

/** Receives the reply as it is produced: each call carries only the NEW text. May be called from any thread. */
fun interface LlmSink { fun onText(delta: String) }

/** A failure with a code the JS side can act on (NO_MODEL, LOW_MEMORY, ...). */
class LlmError(val code: String, message: String) : Exception(message)

/**
 * Everything Meow Coach needs from an on-device language model, and nothing more. [LocalLlmModule] talks only to this interface, so the engine behind
 * it can be replaced (for example by LiteRT-LM once the project's Kotlin toolchain can read its artifacts, see docs/COACH.md) by writing one class and
 * changing [LlmRuntimes.create]; the bridge, the prompt format and the JS screen do not change.
 *
 * Contract: calls are serialised by the caller on one worker thread, except [cancel] and the read-only [isLoaded], which may come from any thread.
 * [generate] blocks until the reply is complete, cancelled or failed.
 */
interface LlmRuntime {
    val id: String
    val version: String
    val isLoaded: Boolean
    /** Blocking, takes seconds. Replaces a model that is already loaded. */
    fun load(modelPath: String, cfg: LlmLoadConfig)
    fun generate(prompt: String, params: LlmGenParams, sink: LlmSink): LlmResult
    fun cancel()
    /** Frees the model's memory. Safe to call when nothing is loaded. */
    fun unload()
}

object LlmRuntimes {
    /** The one place that chooses the engine. */
    fun create(ctx: Context): LlmRuntime = MediaPipeLlmRuntime(ctx)
}
