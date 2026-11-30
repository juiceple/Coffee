import { isAuthorized } from '@/lib/server/auth';
import { errMsg } from '@/lib/server/items';
import { normalizeBrew, normalizeFood } from '@/lib/server/normalize';
import { extractRecipe } from '@/lib/server/recipe-extract';
import { fetchTranscript } from '@/lib/server/youtube';

export const dynamic = 'force-dynamic';
export const maxDuration = 120; // 자막 작업 폴링 + AI 호출

/** POST {url, kind?: 'auto'|'food'|'coffee'} → 유튜브 자막을 AI로 정리해 { kind, recipe } 반환.
 *  저장은 클라이언트가 기존 저장소(repo/foodRepo)로 한다 — 로컬/서버 저장 모드 모두 똑같이 동작하게. */
export async function POST(req: Request) {
  if (!isAuthorized(req)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  let body: { url?: unknown; kind?: unknown };
  try { body = await req.json(); } catch { return Response.json({ error: 'invalid json' }, { status: 400 }); }
  const url = typeof body.url === 'string' ? body.url.trim() : '';
  const hint = body.kind === 'food' || body.kind === 'coffee' ? body.kind : 'auto';
  if (!url) return Response.json({ error: '유튜브 링크가 필요해요' }, { status: 400 });
  try {
    const t = await fetchTranscript(url);
    if (!t.ok) return Response.json({ error: t.message }, { status: 422 });
    const r = await extractRecipe(t.text, hint, url);
    if (!r.ok) return Response.json({ error: r.message }, { status: 422 });
    const recipe = r.recipe.kind === 'food' ? normalizeFood(r.recipe.data) : normalizeBrew(r.recipe.data);
    return Response.json({ kind: r.recipe.kind, recipe });
  } catch (e) { return Response.json({ error: errMsg(e) }, { status: 500 }); }
}
