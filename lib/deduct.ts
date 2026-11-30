import { findPantry } from './meals';
import { formatQty, parseQty, scaleLine } from './scale';
import { parseLine } from './shopping';
import type { FoodRecipe, PantryItem } from './types';

/** 단위를 같은 기준으로 맞춘다 (kg→g, l→ml). 그 외는 그대로 비교. */
const BASE: Record<string, [string, number]> = { kg: ['g', 1000], g: ['g', 1], l: ['ml', 1000], ml: ['ml', 1], 리터: ['ml', 1000], 킬로: ['g', 1000], 킬로그램: ['g', 1000] };
const AMOUNT = /^\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*([가-힣a-zA-Z%]*)/;

export function parseAmount(qty: string): { n: number; unit: string } | null {
  const m = qty.match(AMOUNT); if (!m) return null;
  return { n: parseQty(m[1]), unit: m[2] };
}
const toBase = (a: { n: number; unit: string }) => { const b = BASE[a.unit.toLowerCase()]; return b ? { n: a.n * b[1], unit: b[0] } : { n: a.n, unit: a.unit.toLowerCase() }; };
const back = (n: number, unit: string) => { const b = BASE[unit.toLowerCase()]; return b ? n / b[1] : n; };

export type Deduction = {
  item: PantryItem;
  use: string; // 레시피에서 쓰는 양 (표시용)
  kind: 'reduce' | 'remove' | 'manual';
  newQty?: string; // reduce 일 때 남는 양
  note: string;
};

/** 레시피(배수 적용)에서 쓰는 재료를 냉장고 재고에서 차감하는 제안. 단위가 같아 계산 가능한 것만 자동 제안하고, 나머지는 수동으로 둔다. */
export function computeDeductions(recipe: FoodRecipe, factor: number, pantry: PantryItem[]): Deduction[] {
  const left = new Map<string, { n: number; unit: string }>(); // 재고 id → 계산 중인 남은 양(기준 단위)
  const out = new Map<string, Deduction>();
  for (const raw of recipe.ingredients) {
    const p = parseLine(scaleLine(raw, factor));
    if (!p) continue;
    const item = findPantry(p.name, pantry);
    if (!item) continue;
    const use = p.qty == null ? '' : `${formatQty(p.qty)}${p.unit}`;
    const have = left.get(item.id) ?? (() => { const a = parseAmount(item.qty); return a ? toBase(a) : null; })();
    const need = p.qty == null ? null : toBase({ n: p.qty, unit: p.unit });
    if (!have || !need || have.unit !== need.unit) {
      out.set(item.id, { item, use: use || '분량 없음', kind: 'manual', note: !have ? '재고 수량이 숫자가 아니라 직접 확인' : need ? '단위가 달라 직접 확인' : '레시피에 분량이 없어 직접 확인' });
      continue;
    }
    const rest = have.n - need.n;
    left.set(item.id, { n: Math.max(0, rest), unit: have.unit });
    const orig = parseAmount(item.qty)!;
    out.set(item.id, rest <= 1e-9
      ? { item, use, kind: 'remove', note: '다 써서 목록에서 삭제' }
      : { item, use, kind: 'reduce', newQty: `${formatQty(back(rest, orig.unit))}${orig.unit}`, note: `${item.qty} → ${formatQty(back(rest, orig.unit))}${orig.unit}` });
  }
  return [...out.values()];
}
