// Minimal stand-in for gfx_common.h so lyric_band.h (the two-slot lyric mask store) runs on a desktop.
#pragma once
#include <stdint.h>
#include <stddef.h>
#include <vector>
constexpr uint16_t C_MUTE = 5, C_TEXT = 2;
struct LyrFakeG { std::vector<const uint8_t*> blits; void drawBitmap(int, int, const uint8_t* b, int, int, uint16_t) { blits.push_back(b); } };
static LyrFakeG fakeG; static LyrFakeG* G = &fakeG; static int16_t Y0 = 0;
