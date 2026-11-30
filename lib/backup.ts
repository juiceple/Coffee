import { STORAGE_API, kindRepo, repo, foodRepo } from './repo';
import type { ItemKind } from './types';

export const ALL_KINDS: ItemKind[] = ['brew', 'food', 'pantry', 'bean', 'plan', 'cooklog', 'expense', 'chore', 'gear'];
const NAMES: Record<ItemKind, string> = { brew: '커피 기록', food: '음식 레시피', pantry: '냉장고', bean: '원두', plan: '식단', cooklog: '요리 기록', expense: '고정지출', chore: '집안일', gear: '물건·소모품' };
export const kindName = (k: ItemKind) => NAMES[k];

type Item = { id: string };
const repoOf = (k: ItemKind) => (k === 'brew' ? repo : k === 'food' ? foodRepo : kindRepo<Item>(k)) as { list(): Promise<Item[]>; addMany(x: Item[]): Promise<void>; remove(id: string): Promise<void> };

export type Backup = { app: 'jachwi-hub'; version: 1; exportedAt: string; data: Partial<Record<ItemKind, Item[]>> };

/** 모든 종류의 데이터를 한 객체로 모은다. 종류 하나가 실패하면 어떤 종류인지 알리고 전체를 중단한다(불완전한 백업 방지). */
export async function exportAll(): Promise<Backup> {
  const data: Backup['data'] = {};
  for (const k of ALL_KINDS) {
    try { data[k] = await repoOf(k).list(); }
    catch { throw new Error(`${NAMES[k]}을(를) 불러오지 못해 백업을 중단했어요`); }
  }
  return { app: 'jachwi-hub', version: 1, exportedAt: new Date().toISOString(), data };
}

/** 백업 파일 검증 + 같은 id 는 덮어쓰며 가져온다. 종류별 가져온 개수를 돌려준다. */
export async function importAll(raw: unknown): Promise<Partial<Record<ItemKind, number>>> {
  const b = raw as Partial<Backup>;
  if (!b || b.app !== 'jachwi-hub' || typeof b.data !== 'object' || !b.data) throw new Error('이 앱의 전체 백업 파일이 아니에요');
  const done: Partial<Record<ItemKind, number>> = {};
  for (const k of ALL_KINDS) {
    const items = b.data[k];
    if (!Array.isArray(items)) continue;
    const ok = items.filter((x): x is Item => !!x && typeof (x as Item).id === 'string' && !!(x as Item).id);
    if (!ok.length) continue;
    const r = repoOf(k);
    if (!STORAGE_API) for (const x of ok) await r.remove(x.id); // local 은 add 가 단순 추가라 같은 id 를 먼저 지운다
    await r.addMany(ok); // api 는 서버가 upsert
    done[k] = ok.length;
  }
  return done;
}
