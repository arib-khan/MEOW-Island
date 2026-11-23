/**
 * Best-effort category for the Monitored Apps filter. Android's app list given to JS has only package, name and icon, so categories come
 * from well-known package names. Anything unknown is "other". (A native lookup of ApplicationInfo.category would be more complete.)
 */
export type AppCategory = 'social' | 'media' | 'productivity' | 'other';

const SOCIAL = ['instagram', 'facebook', 'whatsapp', 'telegram', 'snapchat', 'twitter', 'x.android', 'reddit', 'discord', 'linkedin', 'pinterest', 'tiktok', 'musically', 'threads', 'signal', 'messenger', 'wechat', 'tumblr', 'bereal', 'sharechat', 'moj', 'koo'];
const MEDIA = ['youtube', 'spotify', 'netflix', 'primevideo', 'hotstar', 'jiocinema', 'music', 'video', 'twitch', 'soundcloud', 'gaana', 'wynk', 'jiosaavn', 'vlc', 'mxtech', 'zee5', 'sonyliv', 'disney', 'hulu', 'podcast', 'audible', 'kindle', 'photos', 'gallery'];
const PRODUCTIVITY = ['docs', 'sheets', 'slides', 'drive', 'office', 'word', 'excel', 'powerpoint', 'onenote', 'outlook', 'gmail', 'calendar', 'keep', 'notion', 'evernote', 'trello', 'slack', 'teams', 'zoom', 'meet', 'todoist', 'asana', 'calculator', 'clock', 'notes', 'mail', 'dropbox', 'onedrive', 'adobe', 'canva', 'github', 'termux', 'chrome', 'brave', 'firefox', 'edge'];

const has = (pkg: string, list: string[]) => list.some((k) => pkg.includes(k));

export function categoryOf(pkg: string, name = ''): AppCategory {
  const p = (pkg + ' ' + name).toLowerCase();
  if (has(p, SOCIAL)) return 'social';
  if (has(p, MEDIA)) return 'media';
  if (has(p, PRODUCTIVITY)) return 'productivity';
  return 'other';
}
