# Album art pipeline (phone -> ESP32)

Phone (`MediaListener` -> `DeviceLink.syncMusicExtras` -> `ArtCache` -> `ImageTransfers`/`ImageSender` -> BLE)
- `MediaListener` keeps the player's cover (`artFull`) and a fingerprint of its pixels (`artFp`).
- `ArtCache` (memory LRU + bounded disk) turns a cover into the 12 800-byte 80x80 RGB565 block once, off the main thread (centre-crop, halving
  steps, rounded 5/6/5). It is keyed by the pixel fingerprint, so one album cover is stored once.
- `DeviceLink` sends a cover only when the CRC the display reports (`Status.artCrc`) differs, never twice, and drops the transfer of the previous
  track as soon as the track changes. A cover identical to the previous track's but from another album is held back for 1.2 s (players often change
  the title before the picture).
- Writes: image data is "bulk" (no per-packet response when the device allows it, fast connection priority while it moves); state and lyric frames
  are "urgent" and overtake it between frames.
- `MUSIC2` flag bit 3 = "a cover is on its way".

ESP32 (`image_rx.h`, `photo_store.h`, `music_screen.h`)
- Covers are received into a spare RAM slot (3 slots of 12.8 KB, allocated lazily, never in flash). The displayed slot is untouched until the CRC
  matched; then the swap is one step. A BEGIN whose CRC is already cached answers DONE and just switches. Low memory: spare slots are freed first,
  then the cover is received in place (old behaviour).
- The music screen draws a new cover straight over the old one (no blank frame) and keeps the previous cover for at most `ART_KEEP_MS` (2.5 s;
  0 = strict) while the phone says the next one is coming.

Both sides keep working with the other one un-updated (the phone falls back to per-packet responses and its own bookkeeping; the firmware treats a
phone that never sets the pending bit as before). Flash the firmware AND install the app for the full effect; Android caches a bonded device's
GATT table, so after flashing toggle Bluetooth once (or re-pair) to let it see the new write-without-response property.
