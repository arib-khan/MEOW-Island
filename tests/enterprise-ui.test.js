const theme = src('theme/tokens.ts');
const activity = src('core/activitySeries.ts');
const fsUi = require('fs');
const pathUi = require('path');
const fileUi = p => fsUi.readFileSync(pathUi.join(__dirname, '..', p), 'utf8');

function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(x => parseInt(x, 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
}
function contrast(a, b) { const values = [luminance(a), luminance(b)].sort((a, b) => b - a); return (values[0] + .05) / (values[1] + .05); }

test('theme: text, actions and status badges meet 4.5:1 text contrast in both palettes', () => {
  for (const [mode, c] of Object.entries(theme.palettes)) {
    for (const bg of [c.bg, c.surface, c.elevated]) {
      for (const fg of [c.text, c.textMuted, c.primary, c.error, c.warning, c.success]) assert.ok(contrast(fg, bg) >= 4.5, `${mode}: ${fg} on ${bg} (${contrast(fg,bg).toFixed(2)})`);
    }
    assert.ok(contrast(c.controlBorder, c.surface) >= 3 && contrast(c.controlBorder, c.elevated) >= 3, mode + ' control boundary');
    assert.ok(contrast(c.onPrimary, c.primary) >= 4.5, mode + ' primary');
    assert.ok(contrast(c.onError, c.error) >= 4.5, mode + ' danger');
    for (const [tone, pair] of Object.entries(theme.toneColors(c))) assert.ok(contrast(pair.fg, pair.bg) >= 4.5, mode + ' ' + tone);
  }
});
test('theme: explicit theme overrides system and invalid preferences are rejected', () => {
  assert.strictEqual(theme.resolveTheme('system', 'dark'), 'dark');
  assert.strictEqual(theme.resolveTheme('system', 'light'), 'light');
  assert.strictEqual(theme.resolveTheme('system', null), 'light');
  assert.strictEqual(theme.resolveTheme('dark', 'light'), 'dark');
  assert.strictEqual(theme.resolveTheme('light', 'dark'), 'light');
  assert.ok(!theme.isThemePreference('purple') && theme.isThemePreference('system'));
});
test('activity: recorded zero, partial recordings and missing days are distinct', () => {
  const now = new Date(2026, 11, 26);
  const days = { '2026-12-23': { s: 0, g: 8000, p: false }, '2026-12-24': { s: 2450, g: 8000, p: true } };
  const points = activity.activitySeries(now, 4, days, { day: '2026-12-26', steps: 4200, partial: false, hasToday: true });
  assert.deepStrictEqual(Array.from(points, p => p.value), [0, 2450, null, 4200]);
  assert.deepStrictEqual(Array.from(points, p => p.partial), [false, true, false, false]);
  assert.strictEqual(points[3].today, true);
  assert.strictEqual(activity.activitySeries(now, 7, days, { day: '2026-12-25', steps: 999, hasToday: true, partial: false }).pop().value, null, 'stale sensor snapshot is not shown as today');
});
test('activity: month range spans local calendar boundaries without estimates', () => {
  const points = activity.activitySeries(new Date(2027, 0, 3), 30, {});
  assert.strictEqual(points.length, 30);
  assert.strictEqual(points[0].key, '2026-12-05');
  assert.strictEqual(points[29].key, '2027-01-03');
  assert.ok(points.every(x => x.value === null));
  assert.ok(activity.chartScale([null, 0, 8247], 1000) >= 8247);
  assert.ok(activity.chartScale([null, 0], 1000) >= 1000);
});
test('navigation: all five tabs are registered and tools are reachable from Home and More', () => {
  const nav = fileUi('src/nav.tsx'), app = fileUi('src/App.tsx');
  assert.ok(nav.includes("['home', 'health', 'screentime', 'device', 'settings']"));
  for (const route of ['reminders', 'wellbeing', 'coach']) {
    assert.ok(app.includes(route + ':'));
    assert.ok(fileUi('src/screens/Home.tsx').includes(`go('${route}')`));
    assert.ok(fileUi('src/screens/Settings.tsx').includes(`go('${route}')`));
  }
  assert.ok(app.includes('!kb && !canBack && <BottomNavigation'));
});
