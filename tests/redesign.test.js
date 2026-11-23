// Pure logic added by the UI redesign: connection colours and app categories.
const DV = src('core/device.ts');
const AC = src('core/appcategory.ts');

test('device tone: each connection state has its own colour', () => {
  const t = (o) => DV.deviceTone(DV.mergeDeviceState({ paired: true, ...o }));
  assert.strictEqual(t({ state: 'connected', ready: true }), 'success');
  assert.strictEqual(t({ state: 'connecting' }), 'primary');
  assert.strictEqual(t({ state: 'pairing' }), 'primary');
  assert.strictEqual(t({ state: 'reconnecting' }), 'accent');
  assert.strictEqual(t({ state: 'disconnected' }), 'muted');
  assert.strictEqual(t({ state: 'unpaired', paired: false }), 'muted');
  assert.strictEqual(t({ state: 'bluetooth_off' }), 'error');
  assert.strictEqual(t({ state: 'no_permission' }), 'error');
});
test('device tone: an error turns a dropped link red but never a live one', () => {
  const t = (o) => DV.deviceTone(DV.mergeDeviceState({ paired: true, ...o }));
  assert.strictEqual(t({ state: 'disconnected', error: 'GATT 133' }), 'error');
  assert.strictEqual(t({ state: 'reconnecting', error: 'timeout' }), 'error');
  assert.strictEqual(t({ state: 'connected', ready: true, error: 'stale' }), 'success');
  assert.strictEqual(DV.deviceBadge(DV.mergeDeviceState({ state: 'disconnected', paired: true, error: 'x' })), 'Connection error');
  assert.strictEqual(DV.deviceBadge(DV.mergeDeviceState({ state: 'disconnected', paired: true })), 'Paired · disconnected');
});
test('app categories come from well-known packages and default to other', () => {
  assert.strictEqual(AC.categoryOf('com.instagram.android', 'Instagram'), 'social');
  assert.strictEqual(AC.categoryOf('com.whatsapp', 'WhatsApp'), 'social');
  assert.strictEqual(AC.categoryOf('com.google.android.youtube', 'YouTube'), 'media');
  assert.strictEqual(AC.categoryOf('com.spotify.music', 'Spotify'), 'media');
  assert.strictEqual(AC.categoryOf('com.google.android.apps.docs', 'Docs'), 'productivity');
  assert.strictEqual(AC.categoryOf('com.example.randomthing', 'Randomthing'), 'other');
  assert.strictEqual(AC.categoryOf('', ''), 'other');
});
