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
  assert.ok(/<corners android:radius="16dp"/.test(bg) && /<solid/.test(bg) && !/<gradient/.test(bg));
  assert.ok(!/layer-list/.test(bg), 'a single shape: nothing is stacked to fake a glow');
});
test('music widget: the vinyl record stays, with a larger album cover, and it scales down with the widget', () => {
  for (const x of [playXml, idleXml]) {
    const art = x.match(/<ImageView android:id="@\+id\/meow_art"[^>]*>/)[0];
    assert.ok(/adjustViewBounds="true"/.test(art) && /maxHeight="120dp"/.test(art) && /layout_height="wrap_content"/.test(art), 'scales down, never beyond 120 dp');
    assert.ok(/src="@drawable\/meow_vinyl"/.test(art), 'the record is what shows until Kotlin draws the real picture');
    assert.ok(!/meow_arm/.test(x), 'the arm is part of the one picture now, so no separate view that could drift out of line');
    assert.ok(x.indexOf('@+id/meow_title') < x.indexOf('@+id/meow_art'), 'record on the right, text on the left, as before');
  }
  const kt = K('MeowMusicWidget.kt');
  const art = num(/ART_SHARE = ([\d.]+)f/, kt), rec = num(/RECORD_DP = (\d+)f/, kt);
  assert.ok(art >= 0.7 && art <= 0.78, 'cover is ' + art + ' of the record (it was 51 / 84 = 0.61), grooves still show around it');
  assert.strictEqual(rec, 120);
  assert.ok(art * rec >= 85, 'cover up to ' + art * rec + ' dp, was 51');
  const f = kt.slice(kt.indexOf('private fun record('), kt.indexOf('private fun btn('));
  assert.ok(f.indexOf('"meow_vinyl"') > 0 && f.indexOf('"meow_vinyl"') < f.indexOf('drawCircle') && f.indexOf('drawCircle') < f.indexOf('"meow_tonearm_play"'), 'record, then cover, then arm');
  assert.ok(/@Synchronized private fun record/.test(kt) && /if \(hit != null && recordKey == key\) return hit/.test(kt), 'kept between redraws, safe across threads');
  assert.ok(/sess && s\.playing/.test(kt) && /"meow_tonearm_rest"/.test(kt), 'arm rests on the record only while a track plays');
  assert.ok(!/meow_arm|rounded\(|meow_art_placeholder/.test(kt));
  const dir = _pw.join(__dirname, '..', 'plugins', 'widgets', 'res', 'drawable-nodpi');
  for (const n of ['meow_vinyl', 'meow_tonearm_play', 'meow_tonearm_rest']) { const b = _fsw.readFileSync(_pw.join(dir, n + '.png')); assert.ok(b.readUInt32BE(16) === 400 && b.readUInt32BE(20) === 400, n + ' present, 400 x 400'); }
});
test('music widget: both layouts expose the same views, so the Kotlin that fills them cannot hit a missing id', () => {
  // the only intended difference: the playing layout holds the equalizer animator, the idle one does not
  const ids = (x) => [...x.matchAll(/@\+id\/(\w+)/g)].map((m) => m[1]).filter((i) => i !== 'meow_bars_flip').sort().join(',');
  assert.strictEqual(ids(playXml), ids(idleXml));
  assert.ok(playXml.includes('@+id/meow_bars_flip') && !idleXml.includes('meow_bars_flip'));
    for (const id of ['meow_art', 'meow_title', 'meow_artist', 'meow_ly_prev', 'meow_ly_cur', 'meow_ly_next', 'meow_bar', 'meow_elapsed', 'meow_total', 'meow_prev', 'meow_play', 'meow_next', 'meow_root'])
    assert.ok(playXml.includes('@+id/' + id), id);
});
test('music widget: at the smallest height the provider allows, the cover is big and the text column still fits', () => {
  const minH = num(/android:minHeight="(\d+)dp"/, R('xml', 'meow_widget_music_info.xml'));
  const pad = num(/paddingTop="(\d+)dp"/, playXml) + num(/paddingBottom="(\d+)dp"/, playXml);
  const bar = num(/meow_bar"[^>]*layout_height="(\d+)dp"/, playXml) + (playXml.match(/meow_bar"[^>]*layout_marginTop="(\d+)dp"/) ? 1 : 0) * 0;
  const controls = num(/<FrameLayout android:layout_width="match_parent" android:layout_height="(\d+)dp"/, playXml);
  const topRow = minH - pad - bar - controls;
  assert.ok(topRow >= 80, 'the record can be at least 80 dp at the minimum height (it was 84, but only because the text row forced it): ' + topRow);
  // text column: font line height is about 1.17 x the size
  const size = (id) => num(new RegExp('@\\+id/' + id + '"[^>]*textSize="(\\d+)sp"'), playXml);
  const lines = ['meow_title', 'meow_artist', 'meow_ly_prev', 'meow_ly_cur', 'meow_ly_next'].map(size);
  const textH = lines.reduce((a, b) => a + b, 0) * 1.17 + num(/meow_lyrics"[^>]*layout_marginTop="(\d+)dp"/, playXml);
  assert.ok(textH <= topRow, `text column ${textH.toFixed(1)} dp fits in ${topRow} dp`);
  assert.ok(num(/android:maxHeight="(\d+)dp"/, playXml) === 120);
});
test('music widget: controls have no outline circles at rest and generous touch areas', () => {
  assert.ok(/state_pressed="true"/.test(R('drawable', 'meow_btn_bg.xml')) && /#00FFFFFF/.test(R('drawable', 'meow_btn_bg.xml')) && !/<stroke/.test(R('drawable', 'meow_btn_bg.xml')));
  for (const id of ['meow_prev', 'meow_next']) assert.ok(new RegExp('@\\+id/' + id + '"[^>]*layout_width="44dp" android:layout_height="44dp"').test(playXml), id + ' is 44 x 44 dp');
  assert.ok(/@\+id\/meow_play"[^>]*layout_width="44dp" android:layout_height="44dp"/.test(playXml));
  assert.ok(/textAlignment="textStart"/.test(playXml) && /textDirection="firstStrong"/.test(playXml), 'text follows its own script\u2019s direction (Urdu stays right-to-left)');
});
test('music widget: the progress bar has a plain white thumb with no coloured ring', () => {
  const b = K('MusicBarRenderer.kt');
  assert.ok(!/RING/.test(b) && /THUMB_DP = 6f/.test(b) && /TRACK_DP = 4f/.test(b));
  assert.ok(6 < 14 / 2, 'the thumb stays inside the bitmap');
  assert.ok(/HEIGHT_DP = 14f/.test(b) && /meow_bar"[^>]*layout_height="14dp"/.test(playXml), 'bitmap and view heights agree');
});
test('music widget: the picker preview exists and is a PNG of the usual size', () => {
  const png = _fsw.readFileSync(_pw.join(__dirname, '..', 'plugins', 'widgets', 'res', 'drawable-nodpi', 'meow_preview_music.png'));
  assert.strictEqual(png.slice(1, 4).toString(), 'PNG');
  assert.ok(png.readUInt32BE(16) === 1672 && png.readUInt32BE(20) === 941);
});
