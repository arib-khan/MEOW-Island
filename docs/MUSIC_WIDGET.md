# Music player widget

A separate home-screen widget (**Meow Music Player**, 4x2). Left: track title with a small equalizer, artist, and three lyric lines (previous, current, next) where the part of the
current line that has been sung is highlighted word by word. Right: a vinyl record carrying the album cover, with a tonearm. Bottom: progress bar with the thumb, elapsed and total time,
previous / play-pause / next. It is independent of the floating island and the step widgets.

## How it works
* **Data:** it reuses the existing `MediaListener` (Android `MediaSessionManager` / `MediaController`, enabled by the same *Notification access* permission the island uses). No new service, no audio access. It redraws when the track, artwork or play state changes, and not at all if no widget is placed.
* **Lyrics:** the same lookup the ESP32 display uses (`DeviceExtras.Lyrics`, LRCLIB, opt-in in Settings, never for video apps, cached per song), so the widget and the display agree. The lines are ordinary `TextView`s, so every script (Devanagari, Urdu right-to-left, ...) is shaped by Android. While a song plays and the screen is on, only the three lyric texts are updated once a second (a partial update); the progress bar once every 5 seconds. If there are no lyrics the middle line says why ("Lyrics are off", "No lyrics found", ...).
* **Record and arm:** the record is a static picture with the album cover (round) on top. The tonearm lies on the record while a track plays and lifts away when paused or when nothing plays. The record does not spin: a launcher cannot rotate a widget image smoothly without redrawing it continuously, which would cost battery.
* **Equalizer:** the "play" layout holds a `ViewFlipper` of 6 frames (about 150 ms each) that the launcher runs; the "idle" layout shows still bars, so nothing animates or wakes when music is paused, stopped or *Animated music widget* is off. It is **not** driven by audio: Meow Island never captures, records or analyses audio.
* **Buttons:** they call the active session's transport controls. If notification access is missing (no controller), they send a standard media key to whatever player is active, so the widget still works as a remote.
* **States:** playing / paused (arm lifted, play icon) / nothing playing / no notification access (explains how to enable it, never animates). Missing title or artist show "Unknown track" / "Unknown artist"; missing artwork shows the record's own label. Previous/next dim when the player does not support them.
* **Setting:** Settings → Features → **Animated music widget**. Off = still equalizer; the widget still shows the track, lyrics and controls.
* **Add it:** Settings → Home screen widgets → *Music player*, or long-press the home screen → Widgets → Meow Island → Meow Music Player.

## Limits (not verified on a physical launcher yet)
Launchers differ in how they crop/resize widgets and whether they pause the frame animators on their own. The layout is designed for about 280 x 148 dp (4x2); a launcher that gives less height crops the bottom row. Some players do not report artwork or support every control. The widget refreshes when the player reports a change; if our process is killed mid-song it self-heals on the next system update (about 30 minutes).

## Regenerating the artwork
`python3 tools/make_music_player.py` (needs Pillow and numpy) rewrites the record, tonearm and equalizer frames in `plugins/widgets/res/drawable-nodpi/`.
