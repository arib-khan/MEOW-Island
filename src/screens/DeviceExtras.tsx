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
    default: return 'Play a song in any music app to look up its lyrics.';
  }
}

/** Entry to the photo gallery. Always shown on the Device tab, paired or not: photos can be added and arranged on the phone at any time and are sent when the display connects. */
export function PhotoGalleryCard({ ready, openGallery }: { ready: boolean; openGallery: () => void }) {
  return (
    <GlassCard>
      <T.Title>Photo gallery</T.Title>
      <T.Caption style={{ marginTop: spacing.xs }}>Pick photos on this phone. They are compressed small and the display shows them full screen as a slideshow, with the time per photo you choose.</T.Caption>
      <View style={{ marginTop: spacing.md }}><PrimaryButton icon="image" title="Open Photo Gallery" onPress={openGallery} /></View>
      {!ready && <T.Caption style={{ marginTop: spacing.sm }}>Connect to the display to send photos. You can add and arrange them now.</T.Caption>}
    </GlassCard>
  );
}

export function DeviceExtrasCards({ ready, openGallery }: { ready: boolean; openGallery: () => void }) {
  const [n, setN] = useState<{ enabled: boolean; access: boolean; count: number; preview: boolean } | null>(null);
  const [ly, setLy] = useState<'off' | 'online'>('off');
  const [lyInfo, setLyInfo] = useState<{ state: number; detail: string }>({ state: 0, detail: '' });
  const [lyCfg, setLyCfg] = useState<{ language: 'original' | 'english'; offsetMs: number; mode: string }>({ language: 'original', offsetMs: 0, mode: 'original' });
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!deviceExtrasAvailable) return;
    try { setN(await devx.notifsGet()); const l = await devx.lyricsGet(); if (l) { setLy(l.provider === 'online' ? 'online' : 'off'); setLyInfo({ state: l.state, detail: l.detail || '' }); setLyCfg({ language: l.language === 'english' ? 'english' : 'original', offsetMs: l.offsetMs || 0, mode: l.mode || 'original' }); } setErr(''); } catch (e: any) { setErr(e?.message ?? 'Could not read the settings'); }
  }, []);
  useEffect(() => {
    load();
    const poll = setInterval(load, 4000);                      // lyrics status changes while a song plays
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') load(); });   // coming back from Android's notification-access screen
    return () => { sub.remove(); clearInterval(poll); };
  }, [load]);

  if (!deviceExtrasAvailable) return <GlassCard><T.Title>New display screens</T.Title><T.Caption>This APK was built before the new display screens were added. Rebuild the app (see the README) to use them.</T.Caption></GlassCard>;

  const setLang = async (language: 'original' | 'english') => { try { await devx.lyricsSetLanguage(language); await load(); } catch (e: any) { setErr(e?.message ?? 'Failed'); } };
  const nudge = async (delta: number) => { try { await devx.lyricsSetOffset(Math.max(-3000, Math.min(3000, lyCfg.offsetMs + delta))); await load(); } catch (e: any) { setErr(e?.message ?? 'Failed'); } };
  const toggleNotifs = async (on: boolean) => { try { await devx.notifsSetEnabled(on); await load(); } catch (e: any) { setErr(e?.message ?? 'Failed'); } };
  const setLyrics = async (on: boolean) => {
    if (!on) { try { await devx.lyricsSetProvider('off'); setLy('off'); } catch (e: any) { setErr(e?.message ?? 'Failed'); } return; }
    Alert.alert('Turn on online lyrics?', 'For the song that is playing (Spotify, Amazon Music, JioSaavn and other music apps), the title, artist, album and length are sent over HTTPS to lrclib.net, a free community lyrics database, to look up time-synced lyrics. Nothing else is sent. Many songs have no synced lyrics. Without this switch no lyrics are ever fetched.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Turn on', onPress: async () => { try { await devx.lyricsSetProvider('online'); setLy('online'); } catch (e: any) { setErr(e?.message ?? 'Failed'); } } },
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
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }}><T.Title>Music: lyrics</T.Title><StatusBadge tone={ly === 'online' ? 'success' : 'muted'} label={ly === 'online' ? 'Lyrics on' : 'Lyrics off'} /></View>
        <T.Caption style={{ marginTop: spacing.xs }}>The Music screen shows album art, title, artist and progress from the player on this phone. Synced lyrics need an outside source: Android does not provide lyrics and the music apps have no public lyrics service, so none are scraped. You can opt in to LRCLIB (below); with it off the display says "Lyrics are off". Videos (YouTube and similar) never get lyrics. The line under the switch tells you what the last lookup answered.</T.Caption>
        <FeatureToggle icon="music" label="Look up synced lyrics for the playing song (LRCLIB)" value={ly === 'online'} onChange={setLyrics} />
        {ly === 'online' && <T.Caption>{lyricStatus(lyInfo.state)}{lyInfo.detail ? ` (${lyInfo.detail})` : ''}</T.Caption>}
        {ly === 'online' && (
          <View style={{ marginTop: spacing.md }}>
            <T.Strong>Language of the lyrics</T.Strong>
            <T.Caption style={{ marginTop: spacing.xs }}>Hindi, Urdu and other scripts are drawn by the phone, so they show correctly on the display. If this phone cannot draw a script, the display falls back to an English translation or Latin letters by itself. You can also ask for English always (machine translation by mymemory.translated.net: only the lyric text is sent, once per song; the free service has a daily limit).</T.Caption>
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              {lyCfg.language === 'original' ? <PrimaryButton small title="Original language" onPress={() => setLang('original')} /> : <SecondaryButton small title="Original language" onPress={() => setLang('original')} />}
              {lyCfg.language === 'english' ? <PrimaryButton small title="English" onPress={() => setLang('english')} /> : <SecondaryButton small title="English" onPress={() => setLang('english')} />}
            </View>
            {lyCfg.mode === 'english' && <T.Caption style={{ marginTop: spacing.xs }}>Showing an English translation for this song.</T.Caption>}
            {lyCfg.mode === 'romanized' && <T.Caption style={{ marginTop: spacing.xs }}>Showing Latin letters for this song (its script cannot be drawn on this phone).</T.Caption>}
            <View style={{ height: spacing.md }} />
            <T.Strong>Timing</T.Strong>
            <T.Caption style={{ marginTop: spacing.xs }}>The lines follow the song's real position. If a song's lyrics still appear too early or too late, move them here (positive = earlier). This applies to every song.</T.Caption>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm }}>
              <SecondaryButton small title="− 0.1 s" onPress={() => nudge(-100)} />
              <T.Strong>{(lyCfg.offsetMs / 1000).toFixed(1)} s</T.Strong>
              <SecondaryButton small title="+ 0.1 s" onPress={() => nudge(100)} />
              {lyCfg.offsetMs !== 0 && <SecondaryButton small title="Reset" onPress={() => nudge(-lyCfg.offsetMs)} />}
            </View>
          </View>
        )}
      </GlassCard>

      <PhotoGalleryCard ready={ready} openGallery={openGallery} />
      {!!err && <ErrorState text={err} />}
    </>
  );
}
