import type { Brew, FoodRecipe } from '@/lib/types';
import { DEFAULT_TASTE } from '@/lib/types';

const str = (v: unknown, d = '') => (typeof v === 'string' ? v.trim() : v == null ? d : String(v).trim());
const num = (v: unknown, d: number) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const strList = (v: unknown): string[] =>
  (Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : []).map((x) => str(x)).filter(Boolean);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** 비어 있는 선택 필드는 저장하지 않는다 (기존 데이터 모양 유지). */
const opt = (s: Record<string, string>, l: Record<string, string[]>) => ({
  ...Object.fromEntries(Object.entries(s).filter(([, v]) => v)),
  ...Object.fromEntries(Object.entries(l).filter(([, v]) => v.length)),
});

const timesOf = (v: unknown, n: number): number[] | undefined => {
  if (!Array.isArray(v) || !n) return undefined;
  const t = Array.from({ length: n }, (_, k) => Math.max(0, Math.round(Number(v[k]) || 0)));
  return t.some((x) => x > 0) ? t : undefined;
};

export function normalizeFood(i: Record<string, unknown>): FoodRecipe {
  const steps = strList(i.steps);
  const m = i.minutes == null || i.minutes === '' ? null : num(i.minutes, NaN);
  return {
    id: str(i.id) || newId(), title: str(i.title) || '이름 없는 레시피', category: str(i.category),
    servings: str(i.servings), minutes: m != null && Number.isFinite(m) ? m : null,
    ingredients: strList(i.ingredients), steps, tags: strList(i.tags),
    memo: str(i.memo), createdAt: str(i.createdAt) || new Date().toISOString(),
    ...opt({ summary: str(i.summary), difficulty: str(i.difficulty), storage: str(i.storage), source: str(i.source), sourceTitle: str(i.sourceTitle), channel: str(i.channel), thumb: str(i.thumb) }, { tips: strList(i.tips) }),
    ...(timesOf(i.stepTimes, steps.length) ? { stepTimes: timesOf(i.stepTimes, steps.length) } : {}),
  };
}

export function normalizeBrew(i: Record<string, unknown>): Brew {
  const steps = Array.isArray(i.steps)
    ? i.steps.map((s: Record<string, unknown>) => ({ label: str(s?.label), t: num(s?.t, 0), g: num(s?.g, 0) }))
    : [];
  const taste = { ...DEFAULT_TASTE, ...((i.taste as object) ?? {}) };
  return {
    id: str(i.id) || newId(), date: str(i.date) || new Date().toISOString(),
    bean: str(i.bean), roast: str(i.roast, '라이트'), roastDate: str(i.roastDate), dripper: str(i.dripper, 'V60'),
    filter: str(i.filter), dose: num(i.dose, 15), water: num(i.water, 240), temp: num(i.temp, 92), grind: str(i.grind),
    steps, drawdown: i.drawdown == null ? null : num(i.drawdown, 0) || null, tds: i.tds == null ? null : num(i.tds, 0) || null,
    taste, overall: Math.min(5, Math.max(0, Math.round(num(i.overall, 0)))), tags: strList(i.tags), memo: str(i.memo),
    ...opt({ summary: str(i.summary), origin: str(i.origin), process: str(i.process), grinder: str(i.grinder), source: str(i.source), sourceTitle: str(i.sourceTitle), channel: str(i.channel), thumb: str(i.thumb) }, { tips: strList(i.tips) }),
  };
}

export const titleOf = (kind: 'brew' | 'food', d: Brew | FoodRecipe) =>
  kind === 'food' ? (d as FoodRecipe).title : (d as Brew).bean || '이름 없는 원두';

/** 새 종류의 허용 필드. 모르는 필드는 버리고, 숫자 필드는 숫자로 강제한다. */
const SPEC: Record<string, { s: string[]; n: string[] }> = {
  pantry: { s: ['name', 'qty', 'expiry', 'location', 'note', 'addedAt'], n: [] },
  bean: { s: ['name', 'roaster', 'roastDate', 'boughtDate', 'note'], n: ['grams', 'remaining', 'price'] },
  plan: { s: ['date', 'slot', 'recipeId', 'recipeTitle', 'note'], n: [] },
  cooklog: { s: ['date', 'recipeId', 'title', 'memo', 'planId'], n: ['rating'] },
  expense: { s: ['name', 'cycle', 'date', 'category', 'note'], n: ['amount', 'day'] },
  chore: { s: ['name', 'lastDone', 'note'], n: ['everyDays'] },
  gear: { s: ['name', 'purchased', 'warranty', 'lastReplaced', 'location', 'note'], n: ['replaceEveryDays'] },
};
export const GENERIC_KINDS = Object.keys(SPEC);

export function normalizeGeneric(kind: string, i: Record<string, unknown>): { id: string; title: string; data: Record<string, unknown> } {
  const spec = SPEC[kind];
  const data: Record<string, unknown> = { id: str(i.id) || newId() };
  for (const k of spec.s) { const v = str(i[k]).slice(0, 2000); if (v || k !== 'planId') data[k] = v; } // planId 는 있을 때만
  for (const k of spec.n) data[k] = num(i[k], 0);
  const title = str(data.name) || str(data.recipeTitle) || str(data.title) || kind;
  return { id: data.id as string, title, data };
}
