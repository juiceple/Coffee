'use client';
import { useMemo, useState } from 'react';
import { computeDeductions } from '@/lib/deduct';
import type { FoodRecipe, PantryItem } from '@/lib/types';

/** 요리를 기록한 뒤, 쓴 재료를 냉장고 재고에서 빼도록 제안한다. 자동으로 빼지 않고 확인을 받는다. */
export default function DeductPanel({ recipe, factor, pantry, onSave, onRemove, onClose }: {
  recipe: FoodRecipe; factor: number; pantry: PantryItem[];
  onSave: (p: PantryItem) => Promise<boolean>; onRemove: (id: string) => Promise<void>; onClose: () => void;
}) {
  const list = useMemo(() => computeDeductions(recipe, factor, pantry), [recipe, factor, pantry]);
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(list.map((d) => [d.item.id, d.kind !== 'manual'])));
  const [busy, setBusy] = useState(false);
  if (!list.length) return null;
  const apply = async () => {
    setBusy(true);
    for (const d of list) {
      if (!on[d.item.id]) continue;
      if (d.kind === 'reduce') await onSave({ ...d.item, qty: d.newQty! });
      else await onRemove(d.item.id); // remove, 또는 수동 항목을 "다 썼어요"로 체크한 경우
    }
    setBusy(false); onClose();
  };
  return (
    <div className="card flat" style={{ margin: '8px 0' }}>
      <b>🧊 냉장고에서 뺄까요?</b>
      {list.map((d) => (
        <label key={d.item.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '6px 0' }}>
          <input type="checkbox" style={{ width: 'auto', marginTop: 4 }} checked={!!on[d.item.id]} onChange={(e) => setOn((p) => ({ ...p, [d.item.id]: e.target.checked }))} />
          <span><b>{d.item.name}</b> <span className="mute">−{d.use}</span><br /><span className="mute">{d.kind === 'manual' ? `${d.note} (체크하면 다 쓴 걸로 삭제)` : d.note}</span></span>
        </label>
      ))}
      <div className="row"><button className="btn sm primary" disabled={busy} onClick={apply}>적용</button><button className="btn sm" onClick={onClose}>건너뛰기</button></div>
    </div>
  );
}
