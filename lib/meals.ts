import { parseLine } from './shopping';
import { dday } from './dates';
import type { FoodRecipe, PantryItem } from './types';

/** 집에 항상 있다고 보는 기본 양념 — 재고에 없어도 "부족"으로 치지 않는다. */
const STAPLES = ['물', '소금', '후추', '설탕', '식용유', '간장', '참기름', '올리브유', '맛술', '식초', '다진마늘', '깨'];
const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();
export const sameFood = (a: string, b: string) => { const x = norm(a), y = norm(b); return x.length > 0 && y.length > 0 && (x === y || (Math.min(x.length, y.length) >= 2 && (x.includes(y) || y.includes(x)))); };
export const isStaple = (name: string) => STAPLES.some((s) => sameFood(name, s));
export const findPantry = (name: string, pantry: PantryItem[]) => pantry.find((p) => sameFood(name, p.name));

export type Suggestion = { recipe: FoodRecipe; have: string[]; missing: string[]; expiring: string[]; total: number };

/** 가진 재료로 만들 수 있는 레시피. 부족한 재료가 적은 순, 임박 재료를 쓰는 순으로 정렬. */
export function suggestMeals(recipes: FoodRecipe[], pantry: PantryItem[]): Suggestion[] {
  const out: Suggestion[] = [];
  for (const recipe of recipes) {
    const names = recipe.ingredients.map((l) => parseLine(l)?.name).filter((n): n is string => !!n && !isStaple(n));
    if (!names.length) continue;
    const have: string[] = [], missing: string[] = [], expiring: string[] = [];
    for (const n of names) {
      const p = findPantry(n, pantry);
      if (p) { have.push(n); const d = dday(p.expiry); if (d != null && d <= 3) expiring.push(p.name); } else missing.push(n);
    }
    if (have.length) out.push({ recipe, have, missing, expiring, total: names.length });
  }
  return out.sort((a, b) => a.missing.length - b.missing.length || b.expiring.length - a.expiring.length || b.have.length - a.have.length);
}
