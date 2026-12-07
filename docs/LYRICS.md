# Lyrics pipeline (phone -> ESP32)

Lookup (phone, `DeviceExtras.Lyrics`, `LyricsLogic.kt`, `LrcLibProvider.kt`)
- Every music app is eligible (Spotify, Amazon Music, JioSaavn, ...); video apps (YouTube, ...) are not. Opt-in: lyrics are only fetched with the switch on.
- Matching: title/artist/album/length. Time stamps are trusted only when the length is within 6 s of the playing recording; otherwise the text is shown
  without sync. A Devanagari/Urdu title or artist is matched to a Latin database entry through ICU transliteration, and then only when the length agrees.
- Language: "original" draws the lyrics as written; "english" shows a machine translation (MyMemory, once per song, cached). If this phone cannot draw a
  script it falls back by itself to the translation, else to Latin letters.

Timing
- Position = the player's position (extrapolated) + 250 ms display lead + the user's correction (Settings > Music > Timing).
- The next line is scheduled to the millisecond (before, lines could only change on the 1 s tick).

Display
- Lines in ASCII/Latin go as text in MUSIC2. Any other script is drawn by the phone (`LyricBandRenderer`, 224x80 1-bit) and sent as MSG_LYRIC chunks.
- The mask of a line is sent BEFORE the MUSIC2 that makes it current, and the next line's mask is sent while the current one is shown. The ESP32 keeps two
  masks (`lyric_band.h`): the one on screen is never blanked, a broken burst only loses itself, and a short hold (800 ms) bridges a line change.
- Lyric frames go ahead of image data in the phone's write queue and are written without a per-packet response, with the fast connection mode.
