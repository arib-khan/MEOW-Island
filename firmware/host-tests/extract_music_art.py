# Copies the held-cover rule (MusicView + musicHasSession + musicArtMode) verbatim out of music_screen.h so music_art_test.cpp can test it without a display library.
import re, sys
src = open('../MeowIsland/music_screen.h').read()
a = src.index("struct MusicView {"); b = src.index("constexpr int MUS_ART_X")
m = re.search(r"static bool musicHasSession[^\n]*\n", src).group(0)
c = src.index("// 0 = placeholder, 1 = the current track's cover"); e = src.index("\n}\n", src.index("static int musicArtMode")) + 3
open(sys.argv[1] + '/music_art_extract.h', 'w').write(src[a:b] + "\n" + m + "\n" + src[c:e])
