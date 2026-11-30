import { Supadata, SupadataError } from '@supadata/js';

/** 유튜브 URL에서 영상 ID를 뽑는다 (청운 OS lib/column-studio/sources.ts 의 extractVideoId 와 동일 규칙). */
export function extractVideoId(raw: string): string | null {
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '');
  if (host === 'youtu.be') return u.pathname.split('/').filter(Boolean)[0] || null;
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    const p = u.pathname.split('/').filter(Boolean);
    if (['shorts', 'embed', 'live'].includes(p[0]) && p[1]) return p[1];
    return u.searchParams.get('v') || null;
  }
  return null;
}

export type Transcript = { ok: true; text: string } | { ok: false; message: string };

const MAX_CHARS = 60000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const join = (c: unknown) => (typeof c === 'string' ? c : ((c ?? []) as { text: string }[]).map((x) => x.text).join(' '));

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
      const r = await supadata.transcript({ url, lang: 'ko', text: true, mode: 'native' });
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
