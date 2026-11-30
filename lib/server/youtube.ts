import { Supadata, SupadataError } from '@supadata/js';

import { classifyUrl, extractVideoId, thumbUrl } from '@/lib/youtube-id';

export type Transcript = { ok: true; text: string } | { ok: false; message: string };

const MAX_CHARS = 90000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Chunk = { text: string; offset: number };
const clock = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** 자막 조각을 약 20초 단위로 묶어 "[m:ss] 문장" 줄로 만든다 — AI가 단계별 영상 시점을 알 수 있게. */
const join = (c: unknown) => {
  if (typeof c === 'string') return c;
  const out: string[] = []; let start = -1, buf: string[] = [];
  for (const ch of (c ?? []) as Chunk[]) {
    if (start < 0) start = ch.offset;
    buf.push(ch.text);
    if (ch.offset - start >= 20000) { out.push(`[${clock(start)}] ${buf.join(' ')}`); start = -1; buf = []; }
  }
  if (buf.length) out.push(`[${clock(start)}] ${buf.join(' ')}`);
  return out.join('\n');
};

/** Supadata 로 영상에 이미 달린 자막만 가져온다 (mode: native, 1크레딧 — AI 전사는 비용이 커서 하지 않는다).
 *  SUPADATA_API_KEY, SUPADATA_API_KEY_2 순으로 쓰고 한도 초과/인증 실패면 다음 키로 넘어간다. */
export async function fetchTranscript(url: string): Promise<Transcript> {
  const keys = [...new Set([process.env.SUPADATA_API_KEY, process.env.SUPADATA_API_KEY_2].map((k) => k?.trim()).filter((k): k is string => !!k))];
  if (!keys.length) return { ok: false, message: 'SUPADATA_API_KEY 환경변수가 설정되지 않았어요' };
  if (!extractVideoId(url)) return { ok: false, message: '유튜브 영상 링크 형식을 확인해주세요' };

  let last = '';
  for (const key of keys) {
    const supadata = new Supadata({ apiKey: key });
    try {
      // lang 을 안 주면 영어 자동자막이 올 때가 있어 ko 를 우선 지정한다 (없으면 다른 언어로 폴백).
      const r = await supadata.transcript({ url, lang: 'ko', text: false, mode: 'native' });
      let text: string;
      if ('jobId' in r) {
        text = '';
        for (let i = 0; i < 10; i++) {
          await sleep(3000);
          const job = await supadata.transcript.getJobStatus(r.jobId);
          if (job.status === 'completed') { text = join(job.result?.content); break; }
          if (job.status === 'failed') return { ok: false, message: job.error?.message ?? '자막 작업이 실패했어요' };
        }
      } else text = join(r.content);
      if (!text.trim()) return { ok: false, message: '이 영상에서 자막을 가져오지 못했어요 (자막이 없는 영상일 수 있어요)' };
      return { ok: true, text: text.slice(0, MAX_CHARS) };
    } catch (e) {
      last = e instanceof SupadataError ? e.message : e instanceof Error ? e.message : 'Supadata 오류';
      if (e instanceof SupadataError && ['limit-exceeded', 'upgrade-required', 'unauthorized'].includes(e.error)) continue;
      return { ok: false, message: last };
    }
  }
  return { ok: false, message: `사용 가능한 Supadata 키가 없어요 — ${last}` };
}

export type VideoMeta = { title: string; channel: string; thumb: string };

/** 영상 제목·채널·썸네일 (YouTube oEmbed — 키 불필요). 실패해도 썸네일은 ID로 만든다. */
export async function fetchMeta(url: string): Promise<VideoMeta> {
  const id = extractVideoId(url);
  const fallback = { title: '', channel: '', thumb: id ? thumbUrl(id) : '' };
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return fallback;
    const j = (await r.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
    return { title: j.title ?? '', channel: j.author_name ?? '', thumb: j.thumbnail_url || fallback.thumb };
  } catch { return fallback; }
}

/** 재생목록/채널 링크를 영상 링크 목록으로 펼친다 (Supadata). 영상 링크는 그대로 돌려준다. */
export async function listVideos(input: string, limit: number): Promise<{ ok: true; urls: string[] } | { ok: false; message: string }> {
  const kind = classifyUrl(input);
  if (!kind) return { ok: false, message: '유튜브 영상/재생목록/채널 링크가 아니에요' };
  if (kind.type === 'video') return { ok: true, urls: [`https://www.youtube.com/watch?v=${kind.id}`] };
  const key = process.env.SUPADATA_API_KEY?.trim() || process.env.SUPADATA_API_KEY_2?.trim();
  if (!key) return { ok: false, message: 'SUPADATA_API_KEY 환경변수가 설정되지 않았어요' };
  const n = Math.min(30, Math.max(1, limit));
  try {
    const sd = new Supadata({ apiKey: key });
    const r = kind.type === 'playlist'
      ? await sd.youtube.playlist.videos({ id: kind.id, limit: n })
      : await sd.youtube.channel.videos({ id: kind.url, limit: n, type: 'video' });
    const ids = [...(r.videoIds ?? [])].slice(0, n);
    if (!ids.length) return { ok: false, message: '목록에서 영상을 찾지 못했어요' };
    return { ok: true, urls: ids.map((id) => `https://www.youtube.com/watch?v=${id}`) };
  } catch (e) { return { ok: false, message: e instanceof Error ? e.message : '목록을 가져오지 못했어요' }; }
}
