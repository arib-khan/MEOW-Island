import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Alert, View } from 'react-native';
import { spacing } from '../theme/tokens';
import { ErrorState, FeatureToggle, GlassCard, PrimaryButton, SecondaryButton, StatusBadge, T } from '../components';
import { devx, deviceExtrasAvailable, native } from '../native';

/** Device screen cards for the notification display, the Spotify lyrics source and the entry to the photo gallery. */
/** Plain-language meaning of the lyric state the phone reports (DeviceProtocol LY_*). */
function lyricStatus(state: number): string {
  switch (state) {
    case 1: return 'Looking up lyrics…';
    case 2: return 'Synced lyrics found for this song.';
    case 3: return 'No lyrics found for this song.';
    case 4: return 'Lyrics are off.';
    case 5: return 'The lyrics service could not be reached.';
    case 6: return 'Only plain lyrics exist for this song (not time-synced), so none are shown.';
    default: return 'Plays a Spotify song to look up its lyrics.';
  }
}

export function DeviceExtrasCards({ ready, openGallery }: { ready: boolean; openGallery: () => void }) {
  const [n, setN] = useState<{ enabled: boolean; access: boolean; count: number; preview: boolean } | null>(null);
  const [ly, setLy] = useState<'off' | 'lrclib'>('off');
  const [lyInfo, setLyInfo] = useState<{ state: number; detail: string }>({ state: 0, detail: '' });
  const [cap, setCap] = useState<{ enabled: boolean; service: boolean; liveCaption: number; lines: number } | null>(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!deviceExtrasAvailable) return;
    try { setN(await devx.notifsGet()); const l = await devx.lyricsGet(); if (l) { setLy(l.provider === 'lrclib' ? 'lrclib' : 'off'); setLyInfo({ state: l.state, detail: l.detail || '' }); } setCap(await devx.captionsGet()); setErr(''); } catch (e: any) { setErr(e?.message ?? 'Could not read the settings'); }
  }, []);
  useEffect(() => {
    load();
    const poll = setInterval(load, 4000);                      // lyrics / caption status changes while a song or video plays
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') load(); });   // coming back from Android's notification-access screen
    return () => { sub.remove(); clearInterval(poll); };
  }, [load]);

  if (!deviceExtrasAvailable) return <GlassCard><T.Title>New display screens</T.Title><T.Caption>This APK was built before the new display screens were added. Rebuild the app (see the README) to use them.</T.Caption></GlassCard>;

  const toggleCaptions = async (on: boolean) => { try { await devx.captionsSetEnabled(on); await load(); } catch (e: any) { setErr(e?.message ?? 'Failed'); } };
  const toggleNotifs = async (on: boolean) => { try { await devx.notifsSetEnabled(on); await load(); } catch (e: any) { setErr(e?.message ?? 'Failed'); } };
  const setLyrics = async (on: boolean) => {
    if (!on) { try { await devx.lyricsSetProvider('off'); setLy('off'); } catch (e: any) { setErr(e?.message ?? 'Failed'); } return; }
    Alert.alert('Turn on online lyrics?', 'For Spotify, the title, artist and length of the song that is playing are sent over HTTPS to lrclib.net, a free community lyrics database, to look up time-synced lyrics. Nothing else is sent. Many songs have no synced lyrics. Without this switch no lyrics are ever fetched.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Turn on', onPress: async () => { try { await devx.lyricsSetProvider('lrclib'); setLy('lrclib'); } catch (e: any) { setErr(e?.message ?? 'Failed'); } } },
    ]);
  };

  return (
    <>
      <GlassCard>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }}><T.Title>Notifications on the display</T.Title><StatusBadge tone={!!n?.enabled && !!n?.access ? 'success' : n?.enabled ? 'warning' : 'muted'} label={!n?.enabled ? 'Off' : n.access ? 'On' : 'Needs access'} /></View>
        <T.Caption style={{ marginTop: spacing.xs }}>Shows your newest notifications (app, title, a short preview) on the Notifications screen. They go straight from this phone to the display over Bluetooth; nothing is uploaded and nothing is saved on the display or on this phone's storage. The list is kept in memory only, holds the newest 20 for up to 6 hours, and clearing it never dismisses anything on the phone.</T.Caption>
        <FeatureToggle icon="bell" label="Show notifications on the display" value={!!n?.enabled} onChange={toggleNotifs} />
        {!!n?.enabled && !n.access && (
          <View style={{ marginTop: spacing.sm }}>
            <T.Caption>Android needs to allow Meow Island to read notifications. On the next screen switch on Meow Island.</T.Caption>
            <View style={{ height: spacing.sm }} /><PrimaryButton title="Open Notification access settings" onPress={() => native.requestNotificationAccess()} />
          </View>
        )}
        {!!n?.enabled && n.access && <T.Caption>{n.preview ? 'Titles and previews are shown.' : 'Previews are off (Settings › notification previews): only the app name is shown.'} Notifications marked private by their app are never shown. {n.count} in the list now.</T.Caption>}
        {!!n?.enabled && <View style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}><SecondaryButton small title="Clear the display's list" onPress={() => devx.notifsClear().then(load).catch((e: any) => setErr(e?.message ?? 'Failed'))} /></View>}
      </GlassCard>

      <GlassCard>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }}><T.Title>Music: lyrics and captions</T.Title><StatusBadge tone={ly === 'lrclib' ? 'success' : 'muted'} label={ly === 'lrclib' ? 'Lyrics on' : 'Lyrics off'} /></View>
        <T.Caption style={{ marginTop: spacing.xs }}>The Music screen shows album art, title, artist and progress from the player on this phone. Synced lyrics need an outside source: Android does not provide lyrics and Spotify has no public lyrics service, so none are scraped. You can opt in to LRCLIB (below); with it off the display says "Lyrics are off". The line under the switch tells you what the last lookup answered.</T.Caption>
        <FeatureToggle icon="music" label="Look up synced lyrics for Spotify (LRCLIB)" value={ly === 'lrclib'} onChange={setLyrics} />
        {ly === 'lrclib' && <T.Caption>{lyricStatus(lyInfo.state)}{lyInfo.detail ? ` (${lyInfo.detail})` : ''}</T.Caption>}
        <View style={{ height: spacing.md }} />
        <T.Strong>Captions for YouTube, Brave and other players</T.Strong>
        <T.Caption style={{ marginTop: spacing.xs }}>Android gives apps no access to the subtitles of other apps, but it can turn any playing audio into text itself: Live Caption. With the switch below, Meow Island reads the text of that Live Caption window and shows the newest lines on the display's Music screen. It is speech recognised by Android, not the video's own subtitle track, so it can differ from the real subtitles and lags a little. It only works on phones that have Live Caption (Pixel and many Android 10+ phones).</T.Caption>
        <FeatureToggle label="Show Live Caption text on the display" value={!!cap?.enabled} onChange={toggleCaptions} />
        {!!cap?.enabled && (
          <View style={{ marginTop: spacing.sm }}>
            <T.Caption>{cap.service ? '✓ Caption access is on.' : '1. Allow caption access: open Accessibility settings, choose Meow Island captions and switch it on. It reads only Live Caption\u2019s window, ignores calls, and keeps nothing on the phone.'}</T.Caption>
            {!cap.service && <View style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}><PrimaryButton small title="Open Accessibility settings" onPress={() => devx.captionsOpenAccessibility()} /></View>}
            <T.Caption style={{ marginTop: spacing.sm }}>{cap.liveCaption === 1 ? '✓ Live Caption is on.' : cap.liveCaption === 0 ? '2. Live Caption is off: press a volume button, tap the captions icon under the volume slider (or Settings › Sound › Live Caption) and switch it on.' : '2. Make sure Live Caption is on: press a volume button and tap the captions icon, or Settings › Sound › Live Caption. (This phone does not report its state.)'}</T.Caption>
            {cap.service && cap.liveCaption !== 0 && <T.Caption style={{ marginTop: spacing.xs }}>{cap.lines > 0 ? 'Receiving caption text now.' : 'Play a video: the text appears on the display after the first spoken words.'}</T.Caption>}
          </View>
        )}
      </GlassCard>

      <GlassCard>
        <T.Title>Photo gallery</T.Title>
        <T.Caption style={{ marginTop: spacing.xs }}>Pick photos on this phone. They are compressed small and the display shows them full screen as a slideshow, with the time per photo you choose.</T.Caption>
        <View style={{ marginTop: spacing.md }}><PrimaryButton icon="image" title="Open Photo Gallery" onPress={openGallery} /></View>
        {!ready && <T.Caption style={{ marginTop: spacing.sm }}>Connect to the display to send photos. You can add and arrange them now.</T.Caption>}
      </GlassCard>
      {!!err && <ErrorState text={err} />}
    </>
  );
}
