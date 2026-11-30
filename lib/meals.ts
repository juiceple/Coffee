import { parseLine } from './shopping';
import { dday } from './dates';
import type { FoodRecipe, PantryItem } from './types';

/** 집에 항상 있다고 보는 기본 양념 — 재고에 없어도 "부족"으로 치지 않는다. */
const STAPLES = ['물', '소금', '후추', '설탕', '식용유', '간장', '참기름', '올리브유', '맛술', '식초', '다진마늘', '깨'];
const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();
/** 같은 재료로 보는 별칭 묶음. 부분 문자열 포함(고추 ⊂ 고추장)은 같은 재료로 치지 않는다. */
const SYNONYMS = [['계란', '달걀'], ['대파', '파'], ['쪽파', '실파'], ['양파', '적양파'], ['돼지고기', '돈육'], ['소고기', '쇠고기'], ['감자', '햇감자'], ['마늘', '통마늘'], ['부추', '정구지'], ['고춧가루', '고추가루'], ['참기름', '들기름']].map((g) => g.map(norm));
const canon = (s: string) => { const n = norm(s); return SYNONYMS.find((g) => g.includes(n))?.[0] ?? n; };
/** 정확 일치(별칭 포함) 또는 공백으로 나뉜 단어 하나가 정확히 같을 때만 같은 재료. 예: "국산 대파" = "대파", "고추장" ≠ "고추". */
export const sameFood = (a: string, b: string) => {
  const x = canon(a), y = canon(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const tok = (s: string) => s.trim().split(/\s+/).filter((t) => t.length >= 2).map(canon);
  const ta = tok(a), tb = tok(b);
  return (ta.length > 1 || tb.length > 1) && ta.some((t) => tb.includes(t));
};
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
