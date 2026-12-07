// Two-slot lyric mask store (lyric_band.h): a new mask never blanks the one on screen, a broken burst only loses itself,
// the right mask is picked per line, and the hold window bridges a line change without ever showing an old line for long.
#include <cstdio>
#include <cstring>
#include <vector>
#include "protocol.h"
#include "gfx_common.h"
#include "lyric_band.h"
static int passed = 0, failed = 0;
#define CHECK(c, m) do { if (c) passed++; else { failed++; printf("FAIL: %s\n", m); } } while (0)
using namespace meow;
static std::vector<uint8_t> mask(uint8_t fill) { return std::vector<uint8_t>(LYR_BYTES, fill); }
// sends a whole mask as the phone does; stopAfter < 0 = all chunks; skip = chunk index to leave out
static void burst(const std::vector<uint8_t>& m, uint8_t token, uint16_t line, uint32_t now, int stopAfter = -1, int skip = -1) {
  int seq = 0;
  for (size_t off = 0; off < m.size(); off += LYR_CHUNK, seq++) {
    if (stopAfter >= 0 && seq >= stopAfter) return;
    if (seq == skip) continue;
    LyricChunk c; c.token = token; c.seq = (uint8_t)seq; c.line = line; c.w = LYR_W; c.h = LYR_H; c.data = m.data() + off; c.len = (uint8_t)std::min<size_t>(LYR_CHUNK, m.size() - off);
    lyrOnChunk(c, now);
  }
}
int main() {
  uint32_t t = 1000;
  lyrClear();
  burst(mask(0xA1), 1, 3, t); CHECK(lyrReady && lyrValid(3) && lyrLine == 3, "a complete mask is stored for its line");
  lyrSetWanted(3, t);
  uint32_t rev = lyrRev;

  // the next mask arrives while line 3 is on screen: line 3 stays valid and intact the whole time
  { LyricChunk c; auto m = mask(0xB2); c.token = 2; c.seq = 0; c.line = 4; c.w = LYR_W; c.h = LYR_H; c.data = m.data(); c.len = LYR_CHUNK; lyrOnChunk(c, t + 5);
    CHECK(lyrValid(3) && lyrSlot[lyrFind(3)].buf[0] == 0xA1 && lyrPick(3, t + 5) == lyrFind(3), "while the next mask is arriving the current line's mask is untouched and still drawn");
    CHECK(!lyrValid(4), "an incomplete mask is never valid"); }
  burst(mask(0xB2), 2, 4, t + 10); CHECK(lyrValid(3) && lyrValid(4) && lyrRev != rev, "both masks are held once the second completes");
  CHECK(lyrSlot[lyrFind(4)].buf[100] == 0xB2 && lyrSlot[lyrFind(3)].buf[100] == 0xA1, "each slot keeps its own pixels");

  // the line changes to 4: an exact mask exists, no hold needed
  lyrSetWanted(4, t + 20); CHECK(lyrPick(4, t + 20) == lyrFind(4), "the wanted line's own mask is drawn");

  // mask for line 5 replaces the slot that is NOT showing line 4 (that is line 3's)
  burst(mask(0xC3), 3, 5, t + 30); CHECK(lyrValid(4) && lyrValid(5) && !lyrValid(3), "the oldest mask is replaced, the one on screen survives");

  // a burst with a missing chunk is lost alone
  { auto bad = mask(0xD4); burst(bad, 4, 6, t + 40, -1, 3); CHECK(lyrValid(4) && !lyrValid(6), "a burst with a missing chunk is dropped; the mask on screen is never the one sacrificed"); }
  // a burst that stops halfway is dropped by the watchdog; the shown mask stays
  { burst(mask(0xE5), 5, 7, t + 50, 5); CHECK(!lyrValid(7), "half a mask is not valid"); lyrService(t + 50 + 3500); lyrSetWanted(4, t + 60);
    CHECK(lyrValid(4), "a stalled burst is abandoned without touching the mask on screen"); }
  // a chunk of a burst whose start was lost is ignored
  { LyricChunk c; auto m = mask(1); c.token = 9; c.seq = 3; c.line = 8; c.w = LYR_W; c.h = LYR_H; c.data = m.data() + 3 * LYR_CHUNK; c.len = LYR_CHUNK; CHECK(!lyrOnChunk(c, t + 70) && lyrValid(4), "a stray chunk is ignored"); }

  // hold window: the wanted line changes to 9 which has no mask yet -> the newest mask stays (no blank band) for LYR_HOLD_MS only
  { uint32_t t0 = t + 100; lyrSetWanted(9, t0);
    CHECK(lyrPick(9, t0) == lyrNewest() && lyrPick(9, t0 + LYR_HOLD_MS - 1) == lyrNewest(), "right after a line change the newest mask bridges the gap");
    CHECK(lyrPick(9, t0 + LYR_HOLD_MS) == -1, "after the hold window nothing outdated is shown");
    burst(mask(0xF6), 6, 9, t0 + 50); CHECK(lyrPick(9, t0 + 60) == lyrFind(9) && lyrSlot[lyrFind(9)].buf[0] == 0xF6, "the mask for the new line replaces the bridge at once"); }

  // the same line sent again (a translation replaced the text) supersedes the old copy
  { uint32_t t1 = t + 400; lyrSetWanted(9, t1); burst(mask(0x11), 7, 9, t1 + 5); int n = 0; for (int i = 0; i < LYR_SLOTS; i++) if (lyrSlot[i].ready && lyrSlot[i].line == 9) n++;
    CHECK(n == 1 && lyrSlot[lyrFind(9)].buf[0] == 0x11, "a line sent again replaces its old mask instead of living beside it"); }
  // wrong size is rejected, clear empties everything
  { LyricChunk c; uint8_t d[4] = {1, 2, 3, 4}; c.token = 1; c.seq = 0; c.line = 1; c.w = 100; c.h = LYR_H; c.data = d; c.len = 4; CHECK(!lyrOnChunk(c, t), "a mask of the wrong size is rejected"); }
  lyrClear(); CHECK(!lyrReady && lyrFind(9) < 0 && lyrPick(9, t + 150) < 0 || lyrPick(9, t + 150) == -1, "clear empties both slots");
  printf("lyric band tests: %d passed, %d failed\n", passed, failed); return failed ? 1 : 0; }
