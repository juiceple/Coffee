import { isAuthorized } from '@/lib/server/auth';
import { readReceipt } from '@/lib/server/receipt';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const MAX_B64 = 4_000_000; // 약 3MB — 클라이언트가 줄여서 보낸다

/** POST {image: base64(접두어 없음), mime} → 영수증/장 본 사진에서 읽은 식재료 { items }. 저장은 클라이언트가 한다. */
export async function POST(req: Request) {
  if (!isAuthorized(req)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  let body: { image?: unknown; mime?: unknown };
  try { body = await req.json(); } catch { return Response.json({ error: 'invalid json' }, { status: 400 }); }
  const image = typeof body.image === 'string' ? body.image : '', mime = String(body.mime ?? 'image/jpeg');
  if (!image || image.length > MAX_B64) return Response.json({ error: '사진이 없거나 너무 커요' }, { status: 400 });
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) return Response.json({ error: 'jpg/png/webp 사진만 가능해요' }, { status: 400 });
  try { return Response.json({ items: await readReceipt(image, mime) }); }
  catch (e) { return Response.json({ error: e instanceof Error ? e.message : '읽지 못했어요' }, { status: 422 }); }
}
