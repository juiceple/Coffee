import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ItemKind } from '@/lib/types';

let client: SupabaseClient<any, 'coffee', 'coffee'> | null = null;
function db(): SupabaseClient<any, 'coffee', 'coffee'> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았어요');
  return (client ??= createClient<any, 'coffee'>(url, key, { auth: { persistSession: false }, db: { schema: 'coffee' } }));
}

export type Row = { id: string; kind: ItemKind; title: string; data: Record<string, unknown>; created_at: string };

export async function listItems(kind?: ItemKind): Promise<Row[]> {
  let q = db().from('hub_items').select('id,kind,title,data,created_at').order('created_at', { ascending: false });
  if (kind) q = q.eq('kind', kind);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Row[];
}
export async function getItem(id: string): Promise<Row | null> {
  const { data, error } = await db().from('hub_items').select('id,kind,title,data,created_at').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as Row) ?? null;
}
export async function upsertItems(kind: ItemKind, items: { id: string; title: string; data: unknown }[]) {
  if (!items.length) return;
  const { error } = await db().from('hub_items').upsert(
    items.map((i) => ({ id: i.id, kind, title: i.title, data: i.data, updated_at: new Date().toISOString() })),
  );
  if (error) throw error;
}
export async function deleteItem(id: string) {
  const { error } = await db().from('hub_items').delete().eq('id', id);
  if (error) throw error;
}

/** Supabase 오류는 Error 인스턴스가 아니라 일반 객체라 따로 문자열화한다. */
export const errMsg = (e: unknown) =>
  e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
