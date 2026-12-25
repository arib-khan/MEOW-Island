# Meow Island — A Healthier Digital You

## UI/UX audit and implementation

This work starts from main commit `6578a2d`. The existing product is an Android-first, local-first digital wellbeing app. The redesign preserves the React Native, SQLite, native health, MediaPipe/Gemma, notification, accessibility, and Bluetooth/ESP32 boundaries. No new runtime dependency, account system, inferred health readings, or simulated action was added.

| Area | Audit finding | Implemented |
| --- | --- | --- |
| Design system | Static dark palette, oversized corners, ubiquitous heavy shadows, hardcoded status colors | Semantic light/dark palettes; 4/8 spacing; restrained radii; solid surfaces; focus, pressed, error, loading, empty, disabled and selected states. App theme persists in SQLite separately from device/overlay preferences. |
| Navigation | Five tabs plus repeated header shortcuts; tool and settings destinations competed for space | Five primary tabs: Home, Health, Screen time, Device, More. Reminders, wellbeing and coach are exposed on Home and More; wellbeing also has an entry from Screen time. Pushed pages have a back button and hide the tab bar; keyboard gets the available height. |
| Home | Mascot and large island control dominated the dashboard | Today's actual step and water data first, concise setup review, daily tool entries, compact island controls and media. Setup instructions and less-used switches expand on demand. Original native start/stop and permission paths remain. |
| Health | Weekly unlabeled bars, inconsistent missing/partial data, dense heatmap targets | Inspectable 7/30 day graphs with labeled zero baseline and selected date; missing values are null; actual zero and partial recordings remain distinct. Goal ring only represents a configured goal. Existing 5/12-week history uses scrollable, larger day targets. |
| Digital wellbeing / screen time | Oversized emoji, tiny 30-day bars and unclear unrecorded days | Recorded totals and estimates are explicitly identified; common activity chart; feature routes preserved. Screen time still reflects today's device data only; no invented historical figures. |
| Reminders / timers / app limits | Floating add button covered content and forms used inconsistent controls | Clear inline create action, shared segmented filters, themed input focus/sheets and accessible steppers. Existing notification and timer code unchanged. |
| Device / pairing / gallery | Glowing device hero, narrow screen tiles, long permanent troubleshooting block, gallery width assumed full screen | Compact status card with explicit connection label; responsive display controls and expandable help; gallery honors maximum content width. Existing scan, reconnect, Wi-Fi, notifications, lyric consent/language/offset, photo transfer and pairing flows kept. |
| Media / widgets | Player controls competed with title and album art; launcher widget had a gradient and short playback controls | Art/metadata, progress and playback controls separated; actual media duration only; permission and control failure feedback. Original vinyl art/tonearm/lyrics design retained, with a solid matching dark surface, clearer lyric colors, larger native play/skip targets, updated picker preview. Launcher widgets retain dark media styling; they do not follow the in-app theme override. |
| Offline coach | Chat layout, large decorative icon and inconsistent error/empty states | Compact header, themed bubbles and input, clearer model status/feedback and smaller suggestions, existing model import/stop/chat/history/safety logic preserved. |
| Settings / onboarding | Permission loading appeared denied; app theme was not user-configurable | More hub, separate app and overlay appearance, System/Light/Dark selector, permission review after checks complete. All existing preference pages use the shared components. |
| Accessibility / performance | Many reduce-motion listeners, staggered content entrances, endless island preview glow, idle player timer | One reduced-motion subscription, one short route transition, static preview, media progress updates only while playback is active, Android system-respecting haptic feedback on tabs and switches. Scrolling content width capped on tablets, text wraps instead of shrinking, and controls have at least 44dp target intent. |

The repo has no active sleep measurement, profile/account, sign-in or registration route. The AI coach discusses sleep, but Meow Island does not measure sleep. No placeholder or fake screen was introduced. `src/screens/CustomScreen.tsx` is an unrouted prototype whose native bridge was removed before this change. Its legacy palette now follows the theme, but it remains retired and unexposed.

## Design tokens

- `src/theme/tokens.ts`: pure palette, semantic roles, type scale, spacing, radius, layout metrics and tone mapping.
- `src/theme/theme.tsx`: system appearance, stored preference, error handling and legacy mapping. Native AppCompat DayNight is configured by the Expo plugin without adding a dependency.
- `src/components/Base.tsx`, `Controls.tsx`, `Layout.tsx`: shared solid surfaces, buttons, status, state UI, selection, sliders, inputs, sheets, navigation and screen layout. `GlassCard` remains a source-compatible alias only.
- `src/components/ActivityChart.tsx`: accessible selectable daily readings with missing/estimate markers; `src/core/activitySeries.ts`: calendar and scale presentation helpers (no changes to persisted data).
- `src/hooks/useReduceMotion.ts`: one shared accessibility preference listener.

## Verification

`npm test` runs existing feature/protocol regressions plus tests for both palettes' key text and status combinations (4.5:1), local calendar ranges, missing/partial/zero readings and route discoverability. `npm run typecheck` checks the real app entrypoint/import graph. The original full-directory `tsc --noEmit` reports 30 existing errors in the retired CustomScreen prototype; a baseline checkout confirmed the same issue. The new app-only config deliberately excludes no active route.

Validated in this workspace: 127 automated tests passed; the app-entrypoint TypeScript check passed; Expo Android prebuild passed; Metro exported the Android Hermes bundle (4.37 MB, not a release APK). There is no Android SDK/emulator or connected physical device here.

Manual release QA still required on Android hardware (no emulator or ESP32 connected in this workspace):
1. Test 320/360/412dp phones, tablet or split-screen, landscape, and 100%/150%/200% font scale.
2. Verify System/Light/Dark persistence across cold starts and Android settings changes, native dialogs, status/navigation-bar contrast, and TalkBack focus/order/announcement.
3. Test all primary destinations and Home/More shortcuts, hardware back, chat keyboard, reminders sheet, no-data/permission-denied health, 7/30 day inspection, the heatmap.
4. Verify step tracking, partial day, goal reached, hydration schedule, app limits, reminders and timers on-device.
5. Verify media controls with a real player; add and resize Android widgets; check lyrics off, no match, network failure, translation and timing.
6. Pair a real ESP32, disconnect/reconnect, deny Nearby devices, verify Wi-Fi, sync, metadata, display controls, gallery and notifications.
7. Import the existing Gemma model; exercise ready, absent, unsupported, loading, streaming, stop, clear and offline states.
8. Measure release APK size, cold starts, per-screen memory/CPU and long-running battery use on budget Android hardware before release. Run Accessibility Scanner and test with TalkBack; automated contrast is not a full WCAG conformance audit.
