import { isAuthorized } from '@/lib/server/auth';
import { deleteItem, errMsg, listItems, upsertItems } from '@/lib/server/items';
import { GENERIC_KINDS, normalizeBrew, normalizeFood, normalizeGeneric, titleOf } from '@/lib/server/normalize';
import type { ItemKind } from '@/lib/types';

export const dynamic = 'force-dynamic';
const kindOf = (v: unknown): ItemKind | null => (v === 'brew' || v === 'food' || (typeof v === 'string' && GENERIC_KINDS.includes(v)) ? (v as ItemKind) : null);
const deny = () => Response.json({ error: 'unauthorized' }, { status: 401 });
const fail = (e: unknown) => Response.json({ error: errMsg(e) }, { status: 500 });

/** 사이트 UI용 REST. GET ?kind=brew|food  → data 배열 / POST {kind, items[]} → 저장(upsert) / DELETE ?id= */
export async function GET(req: Request) {
  if (!isAuthorized(req)) return deny();
  const kind = kindOf(new URL(req.url).searchParams.get('kind'));
  if (!kind) return Response.json({ error: '잘못된 kind' }, { status: 400 });
  try { return Response.json((await listItems(kind)).map((r) => r.data)); } catch (e) { return fail(e); }
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) return deny();
  let body: { kind?: unknown; items?: unknown };
  try { body = await req.json(); } catch { return Response.json({ error: 'invalid json' }, { status: 400 }); }
  const kind = kindOf(body.kind);
  if (!kind || !Array.isArray(body.items)) return Response.json({ error: 'kind, items[] 필요' }, { status: 400 });
  const rows = body.items.slice(0, 500).map((raw) => {
    if (kind !== 'food' && kind !== 'brew') return normalizeGeneric(kind, raw ?? {});
    const d = kind === 'food' ? normalizeFood(raw ?? {}) : normalizeBrew(raw ?? {});
    return { id: d.id, title: titleOf(kind, d), data: d };
  });
  try { await upsertItems(kind, rows); return Response.json({ ok: true, count: rows.length }); } catch (e) { return fail(e); }
}

export async function DELETE(req: Request) {
  if (!isAuthorized(req)) return deny();
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return Response.json({ error: 'id 필요' }, { status: 400 });
  try { await deleteItem(id); return Response.json({ ok: true }); } catch (e) { return fail(e); }
}
