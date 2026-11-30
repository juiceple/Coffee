import { isAuthorized } from '@/lib/server/auth';
import { errMsg } from '@/lib/server/items';
import { importVideo } from '@/lib/server/import';
import { listVideos } from '@/lib/server/youtube';

export const dynamic = 'force-dynamic';
export const maxDuration = 120; // 자막 작업 폴링 + AI 호출

/** POST {url, kind?: 'auto'|'food'|'coffee'} → 유튜브 자막을 AI로 정리해 { kind, recipe } 반환.
 *  POST {action:'list', url, limit?} → 재생목록/채널을 영상 링크 { urls } 로 펼침.
 *  저장은 클라이언트가 기존 저장소(repo/foodRepo)로 한다 — 로컬/서버 저장 모드 모두 똑같이 동작하게. */
export async function POST(req: Request) {
  if (!isAuthorized(req)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  let body: { url?: unknown; kind?: unknown; action?: unknown; limit?: unknown };
  try { body = await req.json(); } catch { return Response.json({ error: 'invalid json' }, { status: 400 }); }
  const url = typeof body.url === 'string' ? body.url.trim() : '';
  if (!url) return Response.json({ error: '유튜브 링크가 필요해요' }, { status: 400 });
  try {
    if (body.action === 'list') {
      const r = await listVideos(url, Number(body.limit) || 10);
      return r.ok ? Response.json({ urls: r.urls }) : Response.json({ error: r.message }, { status: 422 });
    }
    const hint = body.kind === 'food' || body.kind === 'coffee' ? body.kind : 'auto';
    const r = await importVideo(url, hint);
    if (!r.ok) return Response.json({ error: r.message }, { status: 422 });
    return Response.json({ kind: r.kind, recipe: r.recipe });
  } catch (e) { return Response.json({ error: errMsg(e) }, { status: 500 }); }
}
