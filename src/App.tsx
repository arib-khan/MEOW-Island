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
import { H, ErrorBox, Loading, Sub, useReduceMotion } from './ui';
import { SystemThemeProvider, ThemeProvider, useTheme } from './theme/theme';
import { spacing } from './theme/tokens';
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
      ? <Failure title="Something went wrong" detail="Close and reopen Meow Island to try again." />
      : this.props.children;
  }
}

function Failure({ title, detail }: { title: string; detail: string }) {
  const { colors, mode } = useTheme();
  const { top } = useInsets();
  return <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: spacing.xl, paddingTop: top + spacing.xl }}><StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={colors.bg} /><H>{title}</H><ErrorBox text={detail} /></ScrollView>;
}

/** Every route in the app. Top-level tabs come first; "a/b" routes are pushed pages with a back arrow. */
function Gallery_() { const { back } = useNav(); return <ScreenContainer header={<AppHeader title="Photo gallery" subtitle="Send photos to your display" />}><Gallery back={back} /></ScreenContainer>; }
const ROUTES: Record<string, React.ComponentType> = {
  home: Home, reminders: Reminders, screentime: ScreenTime, health: Health, device: Device, wellbeing: Wellbeing, settings: Settings,
  'health/goals': Health, 'screentime/apps': MonitoredApps, 'device/gallery': Gallery_, coach: Coach,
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
    if (reduce) { v.setValue(1); return; }
    v.setValue(0);
    const a = Animated.timing(v, { toValue: 1, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [route, reduce, v]);
  const Screen = ROUTES[route] ?? Home;
  return <Animated.View style={{ flex: 1, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }) }] }}><Screen /></Animated.View>;
}

function Shell() {
  const { colors, mode } = useTheme();
  const { top } = useInsets();
  const { canBack } = useNav();
  const kb = useKeyboardVisible();
  useEffect(() => {
    dev.start();                      // reconnect a paired Meow Island display (does nothing if none is paired)
    const rec = Notifications.addNotificationReceivedListener((n) => native.postActivity('reminder', 90, '⏰ ' + (n.request.content.body ?? 'Reminder'), 'Reminder', 15000));
    const resp = Notifications.addNotificationResponseReceivedListener((r) => { if (r.actionIdentifier === 'snooze') snooze(r.notification.request.content.body ?? 'Reminder'); });
    Battery.getBatteryLevelAsync().then((l) => { if (l > 0 && l < 0.15) native.postActivity('battery', 40, `🔋 ${Math.round(l * 100)}%`, 'Low battery', 6000); }).catch(() => {});
    return () => { rec.remove(); resp.remove(); };
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: top }}>
      <StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={colors.bg} />
      <View style={{ flex: 1 }}><Routed /></View>
      {/* the chat box gets the whole height while typing */}
      {!kb && !canBack && <BottomNavigation />}
    </View>
  );
}

function Root() {
  const { colors, mode } = useTheme();
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    (async () => {
      try {
        await initDb();
        await setupReminderActions();
        Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false }) });
        setReady(true);
      } catch (e: any) { console.error('Meow Island startup:', e); setErr(String(e?.message ?? e)); }
    })();
  }, []);
  if (err) return <Failure title="Could not start Meow Island" detail="Local data could not be opened. Close and reopen the app. If this persists, contact support before clearing app data." />;
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}><StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={colors.bg} /><Loading label="Starting…" /></View>;
  return <ThemeProvider><ConfigProvider><HealthProvider><WellbeingProvider><NavProvider><Shell /></NavProvider></WellbeingProvider></HealthProvider></ConfigProvider></ThemeProvider>;
}

function AppBody() {
  const { colors } = useTheme();
  return (
    <Boundary>
      {available && nativeCurrent ? <Root /> : (
        <ScrollView style={{ flex: 1, backgroundColor: colors.bg, padding: 20, paddingTop: 60 }}>
          <H>{available ? 'Outdated native build' : 'Native module missing'}</H>
          <Sub>{'This APK was built without the current native code. The previous "npx expo prebuild --platform android --clean" probably failed (EBUSY: a folder was locked). Stop Gradle, close terminals/Explorer windows inside the android folder, run prebuild again from the project root, confirm it prints "Finished prebuild" with no error, then rebuild.'}</Sub>
        </ScrollView>
      )}
    </Boundary>
  );
}

export default function App() { return <SystemThemeProvider><AppBody /></SystemThemeProvider>; }
