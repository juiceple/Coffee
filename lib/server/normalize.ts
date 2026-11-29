import type { Brew, FoodRecipe } from '@/lib/types';
import { DEFAULT_TASTE } from '@/lib/types';

const str = (v: unknown, d = '') => (typeof v === 'string' ? v.trim() : v == null ? d : String(v).trim());
const num = (v: unknown, d: number) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const strList = (v: unknown): string[] =>
  (Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : []).map((x) => str(x)).filter(Boolean);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function normalizeFood(i: Record<string, unknown>): FoodRecipe {
  const m = i.minutes == null || i.minutes === '' ? null : num(i.minutes, NaN);
  return {
    id: str(i.id) || newId(), title: str(i.title) || '이름 없는 레시피', category: str(i.category),
    servings: str(i.servings), minutes: m != null && Number.isFinite(m) ? m : null,
    ingredients: strList(i.ingredients), steps: strList(i.steps), tags: strList(i.tags),
    memo: str(i.memo), createdAt: str(i.createdAt) || new Date().toISOString(),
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
  };
}

export const titleOf = (kind: 'brew' | 'food', d: Brew | FoodRecipe) =>
  kind === 'food' ? (d as FoodRecipe).title : (d as Brew).bean || '이름 없는 원두';
