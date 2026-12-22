# Music player widget

A separate home-screen widget (**Meow Music Player**, 4x2). Left: the album cover, as large as the widget's height allows (up to 120 dp). Right: track title with a small equalizer, artist, and three lyric lines (previous, current, next) where the part of the
current line that has been sung is highlighted word by word. Bottom: progress bar, elapsed and total time, previous / play-pause / next. The card has no border or glow. It is independent of the floating island and the step widgets.

## How it works
* **Data:** it reuses the existing `MediaListener` (Android `MediaSessionManager` / `MediaController`, enabled by the same *Notification access* permission the island uses). No new service, no audio access. It redraws when the track, artwork or play state changes, and not at all if no widget is placed.
* **Lyrics:** the same lookup the ESP32 display uses (`DeviceExtras.Lyrics`, LRCLIB, opt-in in Settings, never for video apps, cached per song), so the widget and the display agree. The lines are ordinary `TextView`s, so every script (Devanagari, Urdu right-to-left, ...) is shaped by Android. While a song plays and the screen is on, only the three lyric texts are updated once a second (a partial update); the progress bar once every 5 seconds. If there are no lyrics the middle line says why ("Lyrics are off", "No lyrics found", ...).
* **Album cover:** drawn by `MeowMusic.rounded()` as a centre-cropped rounded square (corners at 20 % of the side), 120 dp square for this screen's density. In the layout it is a `wrap_content` `ImageView` with `adjustViewBounds`, so the launcher shrinks it when the widget is short (about 80 dp at the smallest height the widget allows) and it never grows past 120 dp. When the player gives no cover (or nothing plays) a rounded tile with a note (`meow_art_placeholder`) takes its place at the same size.
* **Equalizer:** the "play" layout holds a `ViewFlipper` of 6 frames (about 150 ms each) that the launcher runs; the "idle" layout shows still bars, so nothing animates or wakes when music is paused, stopped or *Animated music widget* is off. It is **not** driven by audio: Meow Island never captures, records or analyses audio.
* **Buttons:** they call the active session's transport controls. If notification access is missing (no controller), they send a standard media key to whatever player is active, so the widget still works as a remote.
* **States:** playing / paused (play icon) / nothing playing / no notification access (explains how to enable it, never animates). Missing title or artist show "Unknown track" / "Unknown artist"; missing artwork shows the placeholder tile. Previous/next dim when the player does not support them.
* **Setting:** Settings → Features → **Animated music widget**. Off = still equalizer; the widget still shows the track, lyrics and controls.
* **Add it:** Settings → Home screen widgets → *Music player*, or long-press the home screen → Widgets → Meow Island → Meow Music Player.

## Limits (not verified on a physical launcher yet)
Launchers differ in how they crop/resize widgets and whether they pause the frame animators on their own. The layout is designed for about 280 x 148 dp (4x2); a launcher that gives less height crops the bottom row. Height budget at 148 dp: 14 padding + 14 bar + 38 controls leave 82 dp for the cover and the text column (about 80 dp of text), which `tests/music-widget.test.js` checks. Some players do not report artwork or support every control. The widget refreshes when the player reports a change; if our process is killed mid-song it self-heals on the next system update (about 30 minutes).

## Regenerating the artwork
* `python3 tools/make_music_player.py` (needs Pillow and numpy) rewrites the equalizer frames in `plugins/widgets/res/drawable-nodpi/`.
* `python3 tools/make_music_preview.py` (needs Pillow) redraws `meow_preview_music.png`, the picture the launcher's widget picker shows. It uses placeholder shapes, not real titles or lyrics.
