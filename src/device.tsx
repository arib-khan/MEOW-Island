import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, PermissionsAndroid, Platform } from 'react-native';
import { dev, deviceAvailable, devEvents } from './native';
import { DeviceState, EMPTY_DEVICE, Found, mergeDeviceState, parseFound } from './core/device';

/** Live state of the Meow Island display. Native owns everything (pairing, reconnecting, syncing); this hook only mirrors it and sends commands. */
export function useDevice() {
  const [state, setState] = useState<DeviceState>(EMPTY_DEVICE);
  const [found, setFound] = useState<Found[]>([]);
  const [ready, setReady] = useState(false);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    if (!deviceAvailable) { setReady(true); return; }
    try {
      const st = mergeDeviceState(await dev.getState());
      if (alive.current) setState(st);
      // The permission was granted (in the dialog or in Android's settings) after the link had stopped for lack of it: pick up where it left off.
      if (st.paired && st.state === 'no_permission' && st.permission) { try { await dev.reconnect(); } catch { /* the next state event shows the outcome */ } }
    } catch { /* keep what is shown */ }
    if (alive.current) setReady(true);
  }, []);

  useEffect(() => {
    alive.current = true;
    refresh();
    const sub = AppState.addEventListener('change', (a) => { if (a === 'active') refresh(); });
    const subs = devEvents ? [
      devEvents.addListener('deviceState', (e: any) => { setState(mergeDeviceState(e)); setReady(true); }),
      devEvents.addListener('deviceScan', (e: any) => setFound(parseFound(e?.json))),
    ] : [];
    return () => { alive.current = false; sub.remove(); subs.forEach((x) => x.remove()); try { dev.scanStop(); } catch { /* not scanning */ } };
  }, [refresh]);

  /** Asks Android for the Bluetooth permission this phone needs (Nearby devices on Android 12+, Location on older versions). */
  const requestBluetooth = useCallback(async (): Promise<'granted' | 'denied' | 'blocked'> => {
    if (Platform.OS !== 'android') return 'denied';
    try {
      const P = PermissionsAndroid;
      const r: Record<string, string> = Platform.Version >= 31
        ? await P.requestMultiple([P.PERMISSIONS.BLUETOOTH_SCAN, P.PERMISSIONS.BLUETOOTH_CONNECT])
        : { loc: await P.request(P.PERMISSIONS.ACCESS_FINE_LOCATION) };
      const v = Object.values(r);
      return v.every((x) => x === P.RESULTS.GRANTED) ? 'granted' : v.some((x) => x === P.RESULTS.NEVER_ASK_AGAIN) ? 'blocked' : 'denied';
    } catch { return 'denied'; }
  }, []);
  const askPermission = useCallback(async (): Promise<boolean> => (await requestBluetooth()) === 'granted', [requestBluetooth]);

  /**
   * True when the app may use Bluetooth. Asks if it can. When Android will not show the question again (denied twice), says so and opens the app's
   * settings instead of leaving the person with a button that does nothing.
   */
  const ensurePermission = useCallback(async (): Promise<boolean> => {
    if (await dev.hasPermission()) return true;
    const r = await requestBluetooth();
    if (r === 'blocked') {
      Alert.alert('Allow Nearby devices', 'Android will not ask again. Open the app settings, choose Permissions, and allow “Nearby devices” (on Android 11 and older: Location). Then come back and the display reconnects by itself.',
        [{ text: 'Not now', style: 'cancel' }, { text: 'Open app settings', onPress: () => { Linking.openSettings().catch(() => {}); } }]);
    }
    await refresh();
    return r === 'granted';
  }, [refresh, requestBluetooth]);

  /** Reconnect button: makes sure the permission is there first (the native side cannot ask for it), then reconnects. */
  const reconnect = useCallback(async (): Promise<boolean> => {
    if (!(await ensurePermission())) return false;
    await dev.reconnect();
    return true;
  }, [ensurePermission]);

  const scan = useCallback(async () => {
    if (!(await ensurePermission())) return false;
    setFound([]);
    const ok = await dev.scanStart();
    await refresh();
    return ok;
  }, [ensurePermission, refresh]);

  return { state, found, ready, refresh, scan, askPermission, ensurePermission, reconnect };
}
