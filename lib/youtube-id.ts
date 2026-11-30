/** 클라이언트/서버 공용 유튜브 URL 유틸 (의존성 없음). */
export function extractVideoId(raw: string): string | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '');
  if (host === 'youtu.be') return u.pathname.split('/').filter(Boolean)[0] || null;
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    const p = u.pathname.split('/').filter(Boolean);
    if (['shorts', 'embed', 'live'].includes(p[0]) && p[1]) return p[1];
    return u.searchParams.get('v') || null;
  }
  return null;
}

export type UrlKind = { type: 'video'; id: string } | { type: 'playlist'; id: string } | { type: 'channel'; url: string } | null;

/** 입력 한 줄이 영상/재생목록/채널 중 무엇인지 판별한다. 영상 링크에 list= 가 붙어 있으면 영상으로 본다. */
export function classifyUrl(raw: string): UrlKind {
  const vid = extractVideoId(raw);
  if (vid) return { type: 'video', id: vid };
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '');
  if (host !== 'youtube.com' && host !== 'm.youtube.com') return null;
  const list = u.searchParams.get('list');
  if (u.pathname === '/playlist' && list) return { type: 'playlist', id: list };
  const p = u.pathname.split('/').filter(Boolean);
  if (p[0]?.startsWith('@') || ['channel', 'c', 'user'].includes(p[0])) return { type: 'channel', url: `https://www.youtube.com${u.pathname.replace(/\/(videos|shorts|streams|featured)?\/?$/, '')}` };
  return null;
}

export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const thumbUrl = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
/** 영상의 특정 시점(초)으로 가는 링크. */
export function timeLink(source: string, sec: number): string {
  const id = extractVideoId(source);
  return id ? `${watchUrl(id)}&t=${Math.max(0, Math.floor(sec))}s` : source;
}
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
