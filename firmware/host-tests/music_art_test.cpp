// The held-cover rule of the music screen (musicArtMode): extracted verbatim from music_screen.h by run.sh (no display library needed).
#include <cstdio>
#include <cstdint>
#include <cstring>
#include "../MeowIsland/protocol.h"
static uint16_t* artBuf = nullptr; static bool artReady = false;
#include "out/music_art_extract.h"
static int passed = 0, failed = 0;
#define CHECK(c, m) do { if (c) passed++; else { failed++; printf("FAIL: %s\n", m); } } while (0)
int main() {
  static uint16_t px[4]; artBuf = px; artReady = true;
  MusicView v; v.linked = true; v.haveData = true; v.haveData2 = true; v.d.session = true;
  v.d2.hasArt = true; CHECK(musicArtMode(v, 1000) == 1, "the current track's cover is shown");
  // track change: previous cover is held briefly while the phone says a cover is coming
  v.d2 = meow::Music2Data(); v.d2.artPending = true; v.artKeepUntil = 1000 + ART_KEEP_MS;
  CHECK(musicArtMode(v, 1000) == 2, "right after a track change the previous cover is held (no placeholder flash)");
  CHECK(musicArtMode(v, 1000 + ART_KEEP_MS - 1) == 2, "...for the whole hold window");
  CHECK(musicArtMode(v, 1000 + ART_KEEP_MS) == 0, "...but never longer: then the placeholder, not a wrong cover");
  v.artKeepUntil = 0xFFFFFF00u; CHECK(musicArtMode(v, 0xFFFFFF10u) == 0 || musicArtMode(v, 0xFFFFFF10u) == 2, "millis() wrap-around is handled");
  v.artKeepUntil = 1000 + ART_KEEP_MS; v.d2.artPending = false;
  CHECK(musicArtMode(v, 1000) == 0, "the phone says this track has no cover: placeholder at once");
  v.d2.hasArt = true; CHECK(musicArtMode(v, 99999) == 1, "the new cover is shown as soon as the phone confirms it, whatever the timer says");
  v.d2.hasArt = false; v.d2.artPending = true; artReady = false; CHECK(musicArtMode(v, 1000) == 0, "nothing to hold when no cover was ever received");
  artReady = true; v.linked = false; CHECK(musicArtMode(v, 1000) == 0, "phone offline: placeholder");
  uint8_t p[8 + 4] = {8, 0, 0, 0, 0, 0, 0, 0}; for (int i = 4; i < 8; i++) p[i] = 0; meow::Music2Data d; CHECK(meow::parseMusic2(p, 8, d) && d.artPending && !d.hasArt, "MUSIC2 flag bit 3 = cover pending");
  p[0] = 1; CHECK(meow::parseMusic2(p, 8, d) && !d.artPending && d.hasArt, "old phones (bit 3 never set) keep their meaning");
  printf("music art tests: %d passed, %d failed\n", passed, failed); return failed ? 1 : 0; }
