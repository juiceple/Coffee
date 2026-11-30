import type { Brew, FoodRecipe, ItemKind } from './types';

/** 저장소 인터페이스. NEXT_PUBLIC_STORAGE=local(기본, 브라우저 localStorage) | api(서버 /api/items → Supabase, AI와 공유). */
export interface Repo<T> {
  list(): Promise<T[]>;
  add(x: T): Promise<void>;
  remove(id: string): Promise<void>;
  addMany(xs: T[]): Promise<void>;
}
export const STORAGE_API = process.env.NEXT_PUBLIC_STORAGE === 'api';

const TOKEN_KEY = 'hub.token';
export const tokenStore = {
  get(): string { try { return localStorage.getItem(TOKEN_KEY) ?? ''; } catch { return ''; } },
  set(v: string) { try { localStorage.setItem(TOKEN_KEY, v); } catch {} },
  clear() { try { localStorage.removeItem(TOKEN_KEY); } catch {} },
};
export const AUTH_EVENT = 'hub-auth';

export async function api(path: string, init: RequestInit = {}) {
  const res = await fetch(path, { ...init, headers: { ...init.headers, Authorization: `Bearer ${tokenStore.get()}`, 'Content-Type': 'application/json' } });
  if (res.status === 401) { tokenStore.clear(); window.dispatchEvent(new Event(AUTH_EVENT)); throw new Error('unauthorized'); }
  if (!res.ok) throw new Error(`요청 실패 (${res.status})`);
  return res;
}

function localRepo<T extends { id: string }>(key: string): Repo<T> {
  const read = (): T[] => { try { return JSON.parse(localStorage.getItem(key) ?? '[]'); } catch { return []; } };
  const write = (v: T[]) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };
  return {
    async list() { return read(); },
    async add(x) { write([...read(), x]); },
    async remove(id) { write(read().filter((x) => x.id !== id)); },
    async addMany(xs) { write([...read(), ...xs]); },
  };
}

function apiRepo<T extends { id: string }>(kind: ItemKind): Repo<T> {
  // 서버는 요청당 500개까지만 받으므로 나눠서 보낸다 (큰 백업 가져오기가 잘리지 않도록)
  const save = async (items: T[]) => {
    for (let i = 0; i < items.length; i += 500)
      await api('/api/items', { method: 'POST', body: JSON.stringify({ kind, items: items.slice(i, i + 500) }) });
  };
  return {
    async list() { return (await api(`/api/items?kind=${kind}`)).json(); },
    add: (x) => save([x]),
    addMany: (xs) => save(xs),
    async remove(id) { await api(`/api/items?id=${encodeURIComponent(id)}`, { method: 'DELETE' }); },
  };
}

const make = <T extends { id: string }>(kind: ItemKind, key: string) => (STORAGE_API ? apiRepo<T>(kind) : localRepo<T>(key));
export const repo: Repo<Brew> = make<Brew>('brew', 'brewlog.v1');
export const foodRepo: Repo<FoodRecipe> = make<FoodRecipe>('food', 'hub.food.v1');
/** 음식 레시피는 수정이 필요하므로 add = upsert 로 동작시킨다 (local은 id 중복 제거). */
export async function saveFood(r: FoodRecipe) {
  if (STORAGE_API) return foodRepo.add(r);
  await foodRepo.remove(r.id); return foodRepo.add(r);
}

export const DRAFT_KEY = 'brewlog.draft.v1';
export const draft = {
  load<T>(): T | null { try { return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null'); } catch { return null; } },
  save(v: unknown) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(v)); } catch {} },
};

/** 새 종류(재고·식단·지출 등)용 범용 저장소. local 은 종류별 localStorage 키를 쓴다. */
export function kindRepo<T extends { id: string }>(kind: ItemKind): Repo<T> { return make<T>(kind, `hub.${kind}.v1`); }
/** 저장 = upsert (api 는 서버가 upsert, local 은 같은 id 를 지우고 다시 넣는다). */
export async function upsert<T extends { id: string }>(r: Repo<T>, x: T) {
  if (!STORAGE_API) await r.remove(x.id);
  return r.add(x);
}
