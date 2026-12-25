// Bottom spacing and touch areas, Bluetooth permission and reconnect flow, and the always-available Photo Gallery entry.
const _fs2 = require('fs'), _p2 = require('path');
const rd = (...p) => _fs2.readFileSync(_p2.join(__dirname, '..', ...p), 'utf8').replace(/\r\n/g, '\n');

test('ui: small buttons keep their look but get a touch area of at least 44', () => {
  const b = rd('src', 'components', 'Base.tsx');
  assert.ok(/SMALL_HIT = \{ top: 3, bottom: 3, left: 4, right: 4 \}/.test(b) && /hitSlop=\{small \? SMALL_HIT : undefined\}/.test(b));
  assert.ok(/minHeight: small \? 38 : 48/.test(b), 'look unchanged');
  assert.ok(38 + 3 + 3 >= 44, 'visible height + slop reaches the 44 token');
  assert.ok(/minTouch: 44/.test(rd('src', 'theme', 'tokens.ts')));
});
test('ui: the Health permission button no longer stretches across the whole card', () => {
  assert.ok(/alignSelf: 'flex-start', marginTop: spacing\.sm \}\}><PrimaryButton small title="Grant permission"/.test(rd('src', 'screens', 'Health.tsx')));
  assert.ok(/title="Grant" style=\{\{ flexShrink: 0 \}\}/.test(rd('src', 'screens', 'Home.tsx')), 'Home permission rows keep their button size');
});
test('ui: the bottom bar is padded by the system bar the content really extends under (Android 15 edge to edge)', () => {
  const i = rd('src', 'theme', 'insets.ts');
  assert.ok(/insetsBottom/.test(i) && /AppState/.test(i) && /Dimensions\.addEventListener/.test(i) && !/bottom: 0 \}/.test(i), 'measured, re-measured, not hard-coded');
  assert.ok(/paddingBottom: spacing\.xs \+ bottom/.test(rd('src', 'components', 'Layout.tsx')), 'bottom bar uses it');
  const k = rd('plugins', 'kotlin', 'InsetsModule.kt');
  assert.ok(/coerceIn\(0, bars\)/.test(k) && /contentBottom - barTop/.test(k), 'never more than the bar, and 0 when the content stops above it (older Android, keyboard open)');
  assert.ok(/InsetsModule\(c\)/.test(rd('plugins', 'kotlin', 'IslandModule.kt')));
  assert.ok(/NativeModules\.InsetsModule/.test(rd('src', 'native.ts')) && /Ins \? await Ins\.insetsBottom\(\) : 0/.test(rd('src', 'native.ts')), 'older APKs fall back to 0');
});
test('bluetooth: one place asks for the permission, handles "never ask again", and reconnects once it is granted', () => {
  const d = rd('src', 'device.tsx');
  assert.ok(/NEVER_ASK_AGAIN/.test(d) && /Linking\.openSettings/.test(d), 'blocked: explains and opens the app settings');
  assert.ok(/const reconnect = useCallback/.test(d) && /if \(!\(await ensurePermission\(\)\)\) return false;\s*await dev\.reconnect\(\)/.test(d), 'Reconnect asks first');
  assert.ok(/st\.paired && st\.state === 'no_permission' && st\.permission/.test(d), 'granted in settings: picks up by itself');
  assert.ok(/ensurePermission, reconnect \}/.test(d));
  const ui = rd('src', 'screens', 'Device.tsx');
  assert.ok(/await reconnect\(\)/.test(ui) && !/dev\.reconnect\(\)\)\}/.test(ui.replace(/await dev\.reconnect\(\)/g, '')), 'the Reconnect button goes through the permission check');
  assert.ok(/Bluetooth permission needed/.test(ui) && /allow=\{ensurePermission\}/.test(ui) && /Allow Nearby devices/.test(rd('src', 'screens', 'device', 'PairingCard.tsx')));
});
test('bluetooth: a failed service discovery is retried, not terminal; a stale service list is cleared once', () => {
  const k = rd('plugins', 'kotlin', 'DeviceLink.kt');
  const f = k.slice(k.indexOf('private fun onServices'), k.indexOf('private fun onCccd') > 0 ? k.indexOf('/**\n     * Notifications are on') : undefined);
  assert.ok(/if \(st != BluetoothGatt\.GATT_SUCCESS\) \{[^}]*connectFailed\(/.test(f), 'discovery error -> connectFailed (schedules a reconnect)');
  assert.ok(/!cacheRefreshed && refreshGattCache\(g\)/.test(f) && /cacheRefreshed = false\s*\n\s*ready = true/.test(k), 'once per series, reset when ready');
  assert.ok(/getMethod\("refresh"\)/.test(k) && /catch \(e: Exception\)/.test(k.slice(k.indexOf('private fun refreshGattCache'))), 'best effort');
});
test('bluetooth: the wire protocol and the photo transfer code are untouched', () => {
  const k = rd('plugins', 'kotlin', 'DeviceLink.kt');
  for (const frame of ['DeviceProtocol.hello()', 'DeviceProtocol.screen(id)', 'DeviceProtocol.unpair(clearWifi)']) assert.ok(k.includes(frame), frame);
  assert.ok(/ImageTransfers\.onStatus\(s\)/.test(k) && /Gallery\.onConnected\(\)/.test(k));
});
test('gallery: the Photo Gallery entry is on the Device tab whether or not a display is paired, and the gallery screen is routed', () => {
  const ui = rd('src', 'screens', 'Device.tsx'), ex = rd('src', 'screens', 'DeviceExtras.tsx');
  assert.ok(/export function PhotoGalleryCard/.test(ex) && /Open Photo Gallery/.test(ex));
  assert.ok(/d\.paired \? <DeviceExtrasCards[^:]*: <PhotoGalleryCard ready=\{false\} openGallery=\{\(\) => go\('device\/gallery'\)\} \/>/.test(ui));
  assert.ok(/'device\/gallery': Gallery_/.test(rd('src', 'App.tsx')));
  assert.ok(/Add photos/.test(rd('src', 'screens', 'Gallery.tsx')) && /galleryPick\(\)/.test(rd('src', 'screens', 'Gallery.tsx')), 'upload entry points still there');
});

test('ui: a button is ONE view, so React Native\'s legacy Yoga mode cannot stretch it to its row or scroll area', () => {
  const m = rd('src', 'components', 'motion.tsx');
  const body = m.slice(m.indexOf('export function PressableScale'), m.indexOf('/** Fades and lifts'));
  assert.ok(/Animated\.createAnimatedComponent\(Pressable\)/.test(m), 'press animation on the Pressable itself');
  assert.ok(!/flexGrow/.test(body) && !/<Animated\.View/.test(body), 'no inner growing wrapper');
  assert.ok(/transform: \[\{ scale: v \}\], opacity: disabled \? 0\.5 : 1 \}, style\]/.test(body), 'caller style and animation share the node');
  assert.ok(/onPressIn/.test(body) && /onPressOut/.test(body) && /\{\.\.\.rest\}/.test(body), 'press handlers and hitSlop etc. still pass through');
  assert.ok(!/splitStyle|OUTER/.test(m));
});
test('bluetooth: a failed pairing says why, using the reason Android reports (wrong passkey, timeout, cancelled…)', () => {
  const k = rd('plugins', 'kotlin', 'DeviceLink.kt');
  assert.ok(/android\.bluetooth\.device\.extra\.REASON/.test(k) && /lastBondReason = reason/.test(k));
  assert.ok(/failPairing\(pairFailureText\(lastBondReason\)\)/.test(k), 'the poll uses it');
  const f = k.slice(k.indexOf('private fun pairFailureText'), k.indexOf('private fun failPairing'));
  assert.ok(/1 -> "The code you typed did not match the one on the display\./.test(f) && /6 -> "Pairing took too long/.test(f) && /7 -> "Android paused pairing/.test(f) && /BOOT button for 3 seconds/.test(f));
  assert.ok(/lastBondReason = -1\n/.test(k.slice(k.indexOf('private fun startPairing'))), 'cleared for each new attempt');
});
