# Meow Coach: offline lifestyle chat

A small chatbot (Home → **Meow Coach**) that talks about sleep routines, physical activity, screen time, productivity, habits and general wellbeing. The AI model runs **on the phone**: no account, no API key, no cloud, no network request. It is a lifestyle coach, not a medical tool (see *Safety*).

Scope of this first version: chat only. No health tracking, no personalised analytics, no recommendation dashboards, and the bot cannot see any app data.

## Model and runtime

| | |
|---|---|
| Model | Gemma 3 1B Instruct, INT4 (`gemma3-1b-it-int4.task`, about 530 MB, 2048-token window; the app uses 1536) |
| Runtime | MediaPipe LLM Inference, `com.google.mediapipe:tasks-genai:0.10.27` (a Java library), CPU backend |
| Target | arm64 Android phones, 8 GB RAM recommended (about 1 GB resident while the model is loaded; refuses to start with less than ~1.1 GB free) |

**Why MediaPipe and not LiteRT-LM.** LiteRT-LM is Google's newer, recommended runtime and MediaPipe's LLM API is in maintenance mode. But LiteRT-LM's Android artifacts are compiled with Kotlin 2.2 to 2.4 metadata, and this project builds with Kotlin 1.9.25 (Expo SDK 52). Kotlin 1.9 cannot read that metadata, and upgrading Kotlin would put the whole app build at risk. `tasks-genai` is plain Java, so it drops into the current toolchain and runs the exact model requested. The engine sits behind one interface, so moving later is a small change: implement `LlmRuntime` (e.g. `LiteRtLmRuntime.kt`), change the one line in `LlmRuntimes.create`, switch the Gradle dependency in `plugins/withIsland.js`, and use the `.litertlm` model file. The JS screen, prompt format, safety layer and bridge do not change. The best moment is when the project moves to an Expo SDK that ships Kotlin 2.3 or newer.

## Getting the model onto the phone (once)

The model is not in the APK: it is large and Google's Gemma licence must be accepted by whoever downloads it.

1. On Hugging Face open `litert-community/Gemma3-1B-IT`, accept the Gemma terms (free account) and download **`gemma3-1b-it-int4.task`**. Do not use the `.litertlm` file; the app detects it and says so.
2. In the app: Home → Meow Coach → **Choose model file**. The file is copied into app-private storage (needs ~600 MB free).

Developers can skip the copy: `adb shell mkdir -p /sdcard/Android/data/<package>/files/models && adb push gemma3-1b-it-int4.task /sdcard/Android/data/<package>/files/models/` (the app uses that file in place). The model sheet (sliders icon) shows status and can replace or delete the copy.

## How it works

```
Coach.tsx ── useCoach ── screenUserMessage ──(unsafe)──► fixed reply, model never involved
                │
                └── buildPrompt (Gemma template, trimmed history) ─► native llm bridge ─► LlmRuntime ─► MediaPipe
                │                                                                                   │
                └── screenModelReply (while streaming and at the end) ◄──── llmToken / llmDone events ┘
```

* `src/core/coach/prompt.ts`: system prompt, Gemma 3 chat template, history trimming to a token budget (whole exchanges are dropped, template control tokens are stripped from user text).
* `src/core/coach/safety.ts`: the safety layer, below.
* `src/hooks/useCoach.ts`: state, SQLite history (`coach_messages`, newest 300 kept), streaming, model lifecycle.
* `plugins/kotlin/LocalLlmModule.kt`: bridge, model import, lifecycle. `LlmRuntime.kt` (interface), `MediaPipeLlmRuntime.kt` (engine), `LlmModelStore.kt` (file location and checks).

## Safety

A 1B model cannot be trusted to obey "no medical advice" from the prompt alone, so there are three layers:

1. **Before the model.** Emergencies (chest pain, trouble breathing, stroke signs, overdose, heavy bleeding…), self-harm, requests for diagnosis, medicines, supplements, doses or treatments, and worrying symptoms get a fixed reply and never reach the model. Emergencies point to the local emergency number; self-harm gets crisis lines. This also works without the model installed.
2. **In the prompt.** The system prompt states the same rules.
3. **After the model.** The reply is checked while it streams (the last ~48 characters are held back so a bad phrase is never shown) and at the end. A reply that doses, diagnoses or recommends medicines is cancelled and replaced by the "I can't help with that, see a doctor or pharmacist" message.

The disclaimer is always on screen (line under the input) and in full at the top of the conversation. The patterns are English-only, deliberately conservative heuristics, not clinical triage. **Review the emergency and crisis numbers in `safety.ts` for the regions you ship to.**

## Performance, memory and battery

* Loads only when a message is sent; released after 5 idle minutes, 45 s after the app leaves the foreground, and immediately on Android memory pressure.
* CPU backend (lower memory than GPU, no driver variance), 1536-token window (smaller KV cache, faster prefill), short prompts (history trimmed to ~960 estimated tokens), short answers requested.
* A fresh inference session per reply: nothing is kept between replies, and a cancelled reply cannot corrupt later ones.
* Streamed text is batched (native ~50 ms, UI ~80 ms) so the UI thread stays free; the chat list is virtualised and only the streaming bubble re-renders.
* The keyboard hides the bottom bar on the chat screen only.

## Build notes

* `tasks-genai` adds roughly 20 MB per ABI to the APK. Release builds already use `-PreactNativeArchitectures=arm64-v8a`.
* After pulling this change run `npx expo prebuild --platform android --clean` so the Gradle dependency and the native sources are applied (see `APPLY_ME.txt`). `nativeVersion` is unchanged: older APKs simply show "Update needed" on the chat screen, and safety replies still work.
* Licences: MediaPipe is Apache-2.0; the Gemma model is under the Gemma Terms of Use and Prohibited Use Policy (see `THIRD_PARTY_NOTICES.md`).
