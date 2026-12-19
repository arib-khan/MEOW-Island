import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StatusBar, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Battery from 'expo-battery';
import { available, nativeCurrent, native, dev } from './native';
import { initDb } from './core/db';
import { setupReminderActions, snooze } from './core/reminders';
import { ConfigProvider } from './config';
import { HealthProvider } from './health';
import { WellbeingProvider } from './wellbeing';
import { C, H, ErrorBox, Loading, Sub, useReduceMotion } from './ui';
import { NavProvider, useNav } from './nav';
import { useInsets } from './theme/insets';
import { useKeyboardVisible } from './hooks/useKeyboard';
import { AppHeader, BottomNavigation, ScreenContainer } from './components';
import Home from './screens/Home';
import Reminders from './screens/Reminders';
import ScreenTime from './screens/ScreenTime';
import MonitoredApps from './screens/MonitoredApps';
import Health from './screens/Health';
import Wellbeing from './screens/Wellbeing';
import WbCounter from './screens/wellbeing/Counter';
import WbBlock from './screens/wellbeing/Block';
import WbGoal from './screens/wellbeing/Goal';
import WbAdult from './screens/wellbeing/Adult';
import WbLog from './screens/wellbeing/Log';
import Device from './screens/Device';
import Gallery from './screens/Gallery';
import Coach from './screens/Coach';
import Settings from './screens/Settings';
import IslandPosition from './screens/IslandPosition';
import IslandSettings from './screens/settings/IslandSettings';
import OverlaySettings from './screens/settings/OverlaySettings';
import WidgetsSettings from './screens/settings/WidgetsSettings';
import AppearanceSettings from './screens/settings/AppearanceSettings';
import NotificationsSettings from './screens/settings/NotificationsSettings';
import MonitoringSettings from './screens/settings/MonitoringSettings';
import PermissionsSettings from './screens/settings/PermissionsSettings';
import AboutSettings from './screens/settings/AboutSettings';

class Boundary extends React.Component<{ children: React.ReactNode }, { err?: Error }> {
  state: { err?: Error } = {};
  static getDerivedStateFromError(err: Error) { return { err }; }
  render() {
    return this.state.err
      ? <ScrollView style={{ flex: 1, backgroundColor: C.bg, padding: 20, paddingTop: 60 }}><H>Something went wrong</H><ErrorBox text={String(this.state.err.stack ?? this.state.err.message)} /></ScrollView>
      : this.props.children;
  }
}

/** Every route in the app. Top-level tabs come first; "a/b" routes are pushed pages with a back arrow. */
function Gallery_() { const { back } = useNav(); return <ScreenContainer header={<AppHeader title="Photo gallery" subtitle="Send photos to your display" />}><Gallery back={back} /></ScreenContainer>; }
const ROUTES: Record<string, React.ComponentType> = {
  home: Home, reminders: Reminders, screentime: ScreenTime, health: Health, device: Device, wellbeing: Wellbeing, settings: Settings,
  'screentime/apps': MonitoredApps, 'device/gallery': Gallery_, coach: Coach,
  'wellbeing/counter': WbCounter, 'wellbeing/block': WbBlock, 'wellbeing/goal': WbGoal, 'wellbeing/adult': WbAdult, 'wellbeing/log': WbLog,
  'settings/island': IslandSettings, 'settings/position': IslandPosition, 'settings/overlay': OverlaySettings, 'settings/widgets': WidgetsSettings,
  'settings/appearance': AppearanceSettings, 'settings/notifications': NotificationsSettings, 'settings/monitoring': MonitoringSettings,
  'settings/permissions': PermissionsSettings, 'settings/about': AboutSettings,
};

/** Fades and nudges the page in whenever the route changes. Native-driver only. */
function Routed() {
  const { route } = useNav();
  const v = useRef(new Animated.Value(1)).current;
  const reduce = useReduceMotion();
  useEffect(() => {
    if (reduce) return;
    v.setValue(0);
    const a = Animated.timing(v, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [route, reduce, v]);
  const Screen = ROUTES[route] ?? Home;
  return <Animated.View style={{ flex: 1, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}><Screen /></Animated.View>;
}

function Shell() {
  const { top } = useInsets();
  const { route } = useNav();
  const kb = useKeyboardVisible();
  useEffect(() => {
    dev.start();                      // reconnect a paired Meow Island display (does nothing if none is paired)
    const rec = Notifications.addNotificationReceivedListener((n) => native.postActivity('reminder', 90, '⏰ ' + (n.request.content.body ?? 'Reminder'), 'Reminder', 15000));
    const resp = Notifications.addNotificationResponseReceivedListener((r) => { if (r.actionIdentifier === 'snooze') snooze(r.notification.request.content.body ?? 'Reminder'); });
    Battery.getBatteryLevelAsync().then((l) => { if (l > 0 && l < 0.15) native.postActivity('battery', 40, `🔋 ${Math.round(l * 100)}%`, 'Low battery', 6000); }).catch(() => {});
    return () => { rec.remove(); resp.remove(); };
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: top }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <View style={{ flex: 1 }}><Routed /></View>
      {/* the chat box gets the whole height while typing */}
      {!(kb && route === 'coach') && <BottomNavigation />}
    </View>
  );
}

function Root() {
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    (async () => {
      try {
        await initDb();
        await setupReminderActions();
        Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false }) });
        setReady(true);
      } catch (e: any) { setErr(String(e?.stack ?? e)); }
    })();
  }, []);
  if (err) return <ScrollView style={{ flex: 1, backgroundColor: C.bg, padding: 20, paddingTop: 60 }}><H>Startup failed</H><ErrorBox text={err} /></ScrollView>;
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center' }}><Loading label="Starting…" /></View>;
  return <ConfigProvider><HealthProvider><WellbeingProvider><NavProvider><Shell /></NavProvider></WellbeingProvider></HealthProvider></ConfigProvider>;
}

export default function App() {
  return (
    <Boundary>
      {available && nativeCurrent ? <Root /> : (
        <ScrollView style={{ flex: 1, backgroundColor: C.bg, padding: 20, paddingTop: 60 }}>
          <H>{available ? 'Outdated native build' : 'Native module missing'}</H>
          <Sub>{'This APK was built without the current native code. The previous "npx expo prebuild --platform android --clean" probably failed (EBUSY: a folder was locked). Stop Gradle, close terminals/Explorer windows inside the android folder, run prebuild again from the project root, confirm it prints "Finished prebuild" with no error, then rebuild.'}</Sub>
        </ScrollView>
      )}
    </Boundary>
  );
}
