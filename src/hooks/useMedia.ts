import { useEffect, useState } from 'react';
import { events, Media, native } from '../native';

/** Live "now playing" state from the native media session, with a position that keeps ticking while playing. */
export function useMedia(tickMs = 1000) {
  const [m, setM] = useState<Media>({ active: false });
  const [stamp, setStamp] = useState(Date.now());
  const [, tick] = useState(0);
  useEffect(() => {
    native.getMedia().then((x) => { setM(x); setStamp(Date.now()); }).catch(() => {});
    const sub = events.addListener('media', (x: Media) => { setM(x); setStamp(Date.now()); });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!m.active || !m.playing) return;
    const id = setInterval(() => tick(n => n + 1), tickMs);
    return () => clearInterval(id);
  }, [m.active, m.playing, tickMs]);
  const pos = (m.position ?? 0) + (m.playing ? Date.now() - stamp : 0);
  const progress = m.duration ? Math.max(0, Math.min(1, pos / m.duration)) : 0;
  return { media: m, progress };
}
