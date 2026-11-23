import { useEffect, useState } from 'react';
import { AppInfo, native } from '../native';

let cache: AppInfo[] | null = null;
let inflight: Promise<AppInfo[]> | null = null;

/** Installed apps (name + icon), fetched once per session and shared by every screen. */
export function useInstalledApps() {
  const [apps, setApps] = useState<AppInfo[] | null>(cache);
  const [error, setError] = useState('');
  useEffect(() => {
    if (cache) return;
    let alive = true;
    inflight = inflight ?? native.getInstalledApps();
    inflight.then((a) => { cache = a; if (alive) setApps(a); }).catch((e) => { inflight = null; if (alive) setError(e?.message ?? 'Could not list installed apps'); });
    return () => { alive = false; };
  }, []);
  return { apps, error };
}
