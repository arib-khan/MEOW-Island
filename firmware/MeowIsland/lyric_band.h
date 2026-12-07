// Phone-rendered lyric mask. Android does the text shaping, bidi ordering and font fallback, so Devanagari, Arabic/Urdu RTL, Korean,
// Japanese and every other script render correctly on the ASCII-only TFT. The mask is 1 bit per pixel, 224x80, MSB first, 28 bytes
// per row: rows 0..17 = previous line, 20..59 = current line (up to two wrapped lines), 64..79 = next line.
//
// Chunks are numbered from 0 and accepted strictly in order. A chunk burst whose token changed resets the buffer; an out-of-order
// chunk drops the half-received band (the phone sends the next line shortly). `line` must match MUSIC2's lineIdx before the mask is
// shown, so a late burst can never display the previous lyric line. Default 4MB with spiffs (1.5 MB SPIFFS)
// Phone-rendered lyric mask. Android does the text shaping, bidi ordering and font fallback, so Devanagari, Arabic/Urdu RTL, Korean,
// Japanese and every other script render correctly on the ASCII-only TFT. The mask is 1 bit per pixel, 224x80, MSB first, 28 bytes
// per row: rows 0..17 = previous line, 20..59 = current line (up to two wrapped lines), 64..79 = next line.
//
// TWO mask slots. A new mask is received into the slot that is NOT showing the wanted line, so the mask on screen is never blanked or
// overwritten while the next one arrives (the old single buffer was cleared at the first chunk of every burst, which blanked every
// non-ASCII line for a moment on every line change and lost both masks when one chunk went missing). The phone sends the mask of the line
// that is about to be sung BEFORE its MUSIC2 update and may send the one after it as well, so a line change is a pure swap.
//
// Chunks are numbered from 0 and accepted strictly in order. A burst that breaks (wrong token, a missing chunk, silence for 3 s) is dropped
// on its own: the other slot is untouched. `line` must match MUSIC2's lineIdx before a mask is shown, so a late burst can never put an
// older line on screen; for LYR_HOLD_MS after the wanted line changed the newest mask may stay up instead of a blank band.
#pragma once
#include <string.h>
#include "gfx_common.h"
#include "protocol.h"

constexpr int LYR_X = 8, LYR_TOP = 238;
constexpr int LYR_PREV_H = 18, LYR_CUR_Y = 20, LYR_CUR_H = 40, LYR_NEXT_Y = 64, LYR_NEXT_H = 16;
constexpr int LYR_SLOTS = 2;
constexpr uint32_t LYR_HOLD_MS = 800;

struct LyrSlot { uint8_t buf[meow::LYR_BYTES]; bool ready = false; uint16_t line = 0, got = 0; uint8_t token = 0; uint32_t order = 0; };
static LyrSlot lyrSlot[LYR_SLOTS];
static int lyrRxSlot = -1;                         // slot a burst is being received into, -1 = none
static uint32_t lyrOrder = 0;
static uint16_t lyrWanted = 0; static bool lyrWantedSet = false; static uint32_t lyrHoldUntil = 0;

// Summary of the slots (kept as plain variables: the music screen and the tests read them)
static bool lyrReady = false;                      // some mask is complete
static uint32_t lyrRev = 0;                        // bumps when a mask completes or everything is cleared
static uint16_t lyrLine = 0;                       // line of the newest complete mask
static uint32_t lyrAt = 0;                         // last chunk of the burst in progress

static void lyrRefresh() {
  int n = -1;
  for (int i = 0; i < LYR_SLOTS; i++) if (lyrSlot[i].ready && (n < 0 || lyrSlot[i].order > lyrSlot[n].order)) n = i;
  lyrReady = n >= 0; lyrLine = n >= 0 ? lyrSlot[n].line : 0;
}
static void lyrClear() {
  for (int i = 0; i < LYR_SLOTS; i++) { lyrSlot[i].ready = false; lyrSlot[i].got = 0; }
  lyrRxSlot = -1; lyrWantedSet = false; lyrRev++; lyrRefresh();
}

/** The line the display is showing (MUSIC2 lineIdx). A change opens the short hold window. */
static void lyrSetWanted(uint16_t line, uint32_t now) {
  if (lyrWantedSet && lyrWanted == line) return;
  lyrWanted = line; lyrWantedSet = true; lyrHoldUntil = now + LYR_HOLD_MS;
}

static int lyrFind(uint16_t line) { for (int i = 0; i < LYR_SLOTS; i++) if (lyrSlot[i].ready && lyrSlot[i].line == line) return i; return -1; }
static int lyrNewest() { int n = -1; for (int i = 0; i < LYR_SLOTS; i++) if (lyrSlot[i].ready && (n < 0 || lyrSlot[i].order > lyrSlot[n].order)) n = i; return n; }

/** Slot to draw for `line`: its own mask, else (briefly, right after a line change) the newest mask instead of a blank band, else -1. */
static int lyrPick(uint16_t line, uint32_t now) {
  int e = lyrFind(line); if (e >= 0) return e;
  if ((int32_t)(lyrHoldUntil - now) > 0) return lyrNewest();
  return -1;
}
static bool lyrValid(uint16_t line) { return lyrFind(line) >= 0; }

// Slot for a new burst: an empty one, else the one that is not showing the wanted line (oldest first).
static int lyrVictim() {
  int best = -1;
  for (int i = 0; i < LYR_SLOTS; i++) {
    if (!lyrSlot[i].ready && i != lyrRxSlot) return i;
  }
  for (int i = 0; i < LYR_SLOTS; i++) {
    if (lyrWantedSet && lyrSlot[i].line == lyrWanted) continue;
    if (best < 0 || lyrSlot[i].order < lyrSlot[best].order) best = i;
  }
  if (best < 0) { best = 0; for (int i = 1; i < LYR_SLOTS; i++) if (lyrSlot[i].order < lyrSlot[best].order) best = i; }
  return best;
}

static bool lyrOnChunk(const meow::LyricChunk& c, uint32_t now) {
  if (c.w != meow::LYR_W || c.h != meow::LYR_H || c.len == 0) return false;
  const uint16_t off = (uint16_t)((uint32_t)c.seq * meow::LYR_CHUNK);
  if (c.seq == 0) {
    int v = lyrVictim(); LyrSlot& s = lyrSlot[v];
    s.ready = false; s.got = 0; s.token = c.token; s.line = c.line; lyrRxSlot = v; lyrAt = now; lyrRefresh();
  }
  if (lyrRxSlot < 0) return false;                  // a chunk of a burst whose start we never saw
  LyrSlot& s = lyrSlot[lyrRxSlot];
  if (c.token != s.token || off != s.got || (uint32_t)off + c.len > meow::LYR_BYTES) { s.ready = false; s.got = 0; lyrRxSlot = -1; return false; }   // only this burst is lost
  memcpy(s.buf + off, c.data, c.len);
  s.got += c.len; lyrAt = now;
  if (s.got >= meow::LYR_BYTES) {
    s.ready = true; s.order = ++lyrOrder; lyrRxSlot = -1; lyrRev++;
    for (int i = 0; i < LYR_SLOTS; i++) if (&lyrSlot[i] != &s && lyrSlot[i].ready && lyrSlot[i].line == s.line) lyrSlot[i].ready = false;   // same line sent again (new text, e.g. a translation): the newest copy wins
    lyrRefresh();
  }
  return true;
}

/** A burst that stopped halfway (link hiccup) is dropped instead of lingering; the finished masks stay. */
static void lyrService(uint32_t now) {
  if (lyrRxSlot >= 0 && (uint32_t)(now - lyrAt) > 3000) { lyrSlot[lyrRxSlot].ready = false; lyrSlot[lyrRxSlot].got = 0; lyrRxSlot = -1; }
}

/** Draws the three strips of a slot in the existing lyric-zone colours. `G`/`Y0` may be the TFT or the band canvas. */
static void lyrDrawSlot(int i) {
  if (i < 0 || i >= LYR_SLOTS || !lyrSlot[i].ready) return;
  const uint8_t* m = lyrSlot[i].buf;
  G->drawBitmap(LYR_X, LYR_TOP - Y0, m, meow::LYR_W, LYR_PREV_H, C_MUTE);
  G->drawBitmap(LYR_X, LYR_TOP + LYR_CUR_Y - Y0, m + (size_t)LYR_CUR_Y * meow::LYR_ROW, meow::LYR_W, LYR_CUR_H, C_TEXT);
  G->drawBitmap(LYR_X, LYR_TOP + LYR_NEXT_Y - Y0, m + (size_t)LYR_NEXT_Y * meow::LYR_ROW, meow::LYR_W, LYR_NEXT_H, C_MUTE);
}
