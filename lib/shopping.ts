import { formatQty, parseQty, scaleLine } from './scale';
import type { FoodRecipe } from './types';

export type ShopItem = { key: string; name: string; qty: number | null; unit: string; text: string };

const LINE = /^(.*?)\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?|[½⅓⅔¼¾])\s*([가-힣a-zA-Z%]*)/;

/** 재료 줄 → 이름/수량/단위. 숫자가 없으면 수량 없이 이름만. */
export function parseLine(raw: string): { name: string; qty: number | null; unit: string } | null {
  const line = raw.replace(/\([^)]*\)/g, '').replace(/[,，]\s*$/, '').trim();
  if (!line || /^\[.*\]$/.test(line)) return null;
  const m = line.match(LINE);
  if (!m || !m[1].trim()) return { name: line.replace(/\s*(약간|적당량|조금)$/, '').trim(), qty: null, unit: '' };
  return { name: m[1].trim(), qty: parseQty(m[2]), unit: m[3] };
}

/** 여러 레시피(각각 배수 지정)의 재료를 이름+단위 기준으로 합산한다. */
export function buildShoppingList(picks: { recipe: FoodRecipe; factor: number }[]): ShopItem[] {
  const map = new Map<string, ShopItem>();
  for (const { recipe, factor } of picks) {
    for (const raw of recipe.ingredients) {
      const p = parseLine(scaleLine(raw, factor));
      if (!p) continue;
      const key = `${p.name}|${p.unit}|${p.qty == null ? 'n' : 'q'}`;
      const prev = map.get(key);
      if (prev) { if (p.qty != null) prev.qty = (prev.qty ?? 0) + p.qty; }
      else map.set(key, { key, name: p.name, qty: p.qty, unit: p.unit, text: '' });
    }
  }
  return [...map.values()]
    .map((i) => ({ ...i, text: i.qty == null ? i.name : `${i.name} ${formatQty(i.qty)}${i.unit}` }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}
