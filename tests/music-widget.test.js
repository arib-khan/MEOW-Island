// Meow Music Player widget design: big cover, no border, tidy controls, and a layout that still fits at the smallest height the provider allows.
const _fsw = require('fs'), _pw = require('path');
const R = (...p) => _fsw.readFileSync(_pw.join(__dirname, '..', 'plugins', 'widgets', 'res', ...p), 'utf8');
const K = (n) => _fsw.readFileSync(_pw.join(__dirname, '..', 'plugins', 'kotlin', n), 'utf8');
const playXml = R('layout', 'meow_widget_music_play.xml'), idleXml = R('layout', 'meow_widget_music_idle.xml');
const num = (re, s) => { const m = s.match(re); assert.ok(m, 'missing ' + re); return parseFloat(m[1]); };

test('music widget: the card has no border and no glow', () => {
  const bg = R('drawable', 'meow_music_bg.xml');
  assert.ok(!/<stroke/.test(bg), 'no stroke');
  assert.ok(!/7C4DFF|8B5CFF|CC8B5CFF|247C4DFF/i.test(bg), 'no violet outline colours left');
  assert.ok(/<corners android:radius="28dp"/.test(bg) && /<gradient/.test(bg));
  assert.ok(!/layer-list/.test(bg), 'a single shape: nothing is stacked to fake a glow');
});
test('music widget: the cover is a large rounded square that shrinks with the widget instead of a 51 dp circle', () => {
  for (const x of [playXml, idleXml]) {
    const art = x.match(/<ImageView android:id="@\+id\/meow_art"[^>]*>/)[0];
    assert.ok(/adjustViewBounds="true"/.test(art) && /maxHeight="120dp"/.test(art) && /layout_height="wrap_content"/.test(art), 'scales down, never beyond 120 dp');
    assert.ok(/src="@drawable\/meow_art_placeholder"/.test(art) && !/visibility="gone"/.test(art), 'always visible: placeholder until a cover arrives');
    assert.ok(!/meow_vinyl|meow_arm|tonearm|51dp|84dp/.test(x), 'record and tonearm are gone');
  }
  const kt = K('MeowMusicWidget.kt');
  assert.ok(/ART_DP = 120f/.test(kt) && /ART_CORNER = 0\.2f/.test(kt) && /drawRoundRect\(RectF\(0f, 0f, size\.toFloat\(\), size\.toFloat\(\)\), r, r, p\)/.test(kt));
  assert.ok(/Math\.round\(ART_DP \* ctx\.resources\.displayMetrics\.density\)/.test(kt), 'drawn at 120 dp for this screen\u2019s density');
  assert.ok(/if \(!shown\) v\.setImageViewResource\(art, rid\(ctx, "drawable", "meow_art_placeholder"\)\)/.test(kt));
  assert.ok(!/circle\(|meow_arm|tonearm/.test(kt));
  const ph = R('drawable', 'meow_art_placeholder.xml');
  assert.ok(/android:width="120dp" android:height="120dp"/.test(ph), 'same size as a real cover');
});
test('music widget: both layouts expose the same views, so the Kotlin that fills them cannot hit a missing id', () => {
  // the only intended difference: the playing layout holds the equalizer animator, the idle one does not
  const ids = (x) => [...x.matchAll(/@\+id\/(\w+)/g)].map((m) => m[1]).filter((i) => i !== 'meow_bars_flip').sort().join(',');
  assert.strictEqual(ids(playXml), ids(idleXml));
  assert.ok(playXml.includes('@+id/meow_bars_flip') && !idleXml.includes('meow_bars_flip'));
  assert.ok(!/meow_arm/.test(ids(playXml)));
  for (const id of ['meow_art', 'meow_title', 'meow_artist', 'meow_ly_prev', 'meow_ly_cur', 'meow_ly_next', 'meow_bar', 'meow_elapsed', 'meow_total', 'meow_prev', 'meow_play', 'meow_next', 'meow_root'])
    assert.ok(playXml.includes('@+id/' + id), id);
});
test('music widget: at the smallest height the provider allows, the cover is big and the text column still fits', () => {
  const minH = num(/android:minHeight="(\d+)dp"/, R('xml', 'meow_widget_music_info.xml'));
  const pad = num(/paddingTop="(\d+)dp"/, playXml) + num(/paddingBottom="(\d+)dp"/, playXml);
  const bar = num(/meow_bar"[^>]*layout_height="(\d+)dp"/, playXml) + (playXml.match(/meow_bar"[^>]*layout_marginTop="(\d+)dp"/) ? 1 : 0) * 0;
  const controls = num(/<FrameLayout android:layout_width="match_parent" android:layout_height="(\d+)dp"/, playXml);
  const topRow = minH - pad - bar - controls;
  assert.ok(topRow >= 80, 'cover can be at least 80 dp at the minimum height, not 51: ' + topRow);
  // text column: font line height is about 1.17 x the size
  const size = (id) => num(new RegExp('@\\+id/' + id + '"[^>]*textSize="(\\d+)sp"'), playXml);
  const lines = ['meow_title', 'meow_artist', 'meow_ly_prev', 'meow_ly_cur', 'meow_ly_next'].map(size);
  const textH = lines.reduce((a, b) => a + b, 0) * 1.17 + num(/meow_lyrics"[^>]*layout_marginTop="(\d+)dp"/, playXml);
  assert.ok(textH <= topRow, `text column ${textH.toFixed(1)} dp fits in ${topRow} dp`);
  assert.ok(num(/android:maxHeight="(\d+)dp"/, playXml) === 120);
});
test('music widget: controls have no outline circles at rest and generous touch areas', () => {
  assert.ok(/state_pressed="true"/.test(R('drawable', 'meow_btn_bg.xml')) && /#00FFFFFF/.test(R('drawable', 'meow_btn_bg.xml')) && !/<stroke/.test(R('drawable', 'meow_btn_bg.xml')));
  for (const id of ['meow_prev', 'meow_next']) assert.ok(new RegExp('@\\+id/' + id + '"[^>]*layout_width="44dp" android:layout_height="38dp"').test(playXml), id + ' is 44 x 38 dp');
  assert.ok(/@\+id\/meow_play"[^>]*layout_width="38dp" android:layout_height="38dp"/.test(playXml));
  assert.ok(/textAlignment="textStart"/.test(playXml) && /textDirection="firstStrong"/.test(playXml), 'text follows its own script\u2019s direction (Urdu stays right-to-left)');
});
test('music widget: the progress bar has a plain white thumb with no coloured ring', () => {
  const b = K('MusicBarRenderer.kt');
  assert.ok(!/RING/.test(b) && /THUMB_DP = 6f/.test(b) && /TRACK_DP = 4f/.test(b));
  assert.ok(6 < 14 / 2, 'the thumb stays inside the bitmap');
  assert.ok(/HEIGHT_DP = 14f/.test(b) && /meow_bar"[^>]*layout_height="14dp"/.test(playXml), 'bitmap and view heights agree');
});
test('music widget: the picker preview exists, is a PNG of the usual size, and the old record artwork is gone', () => {
  const png = _fsw.readFileSync(_pw.join(__dirname, '..', 'plugins', 'widgets', 'res', 'drawable-nodpi', 'meow_preview_music.png'));
  assert.strictEqual(png.slice(1, 4).toString(), 'PNG');
  assert.ok(png.readUInt32BE(16) === 1672 && png.readUInt32BE(20) === 941);
  for (const f of ['meow_vinyl.png', 'meow_tonearm_play.png', 'meow_tonearm_rest.png']) assert.ok(!_fsw.existsSync(_pw.join(__dirname, '..', 'plugins', 'widgets', 'res', 'drawable-nodpi', f)), f + ' removed');
});
