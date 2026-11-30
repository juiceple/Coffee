'use client';
import { useEffect, useMemo, useState } from 'react';
import { buildShoppingList } from '@/lib/shopping';
import type { FoodRecipe } from '@/lib/types';

const KEY = 'hub.shop.checked.v1';
const FACTORS = [0.5, 1, 2, 3];

/** 여러 레시피를 골라 재료를 합산한 장보기 목록. 체크 상태는 이 기기에 저장된다. */
export default function ShoppingList({ items, onClose }: { items: FoodRecipe[]; onClose: () => void }) {
  const [pick, setPick] = useState<Record<string, number>>({}); // id → 배수
  const [done, setDone] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  useEffect(() => { try { setDone(new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]'))); } catch {} }, []);
  const toggle = (k: string) => setDone((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); try { localStorage.setItem(KEY, JSON.stringify([...n])); } catch {} return n; });

  const list = useMemo(
    () => buildShoppingList(items.filter((r) => pick[r.id]).map((r) => ({ recipe: r, factor: pick[r.id] }))),
    [items, pick],
  );
  const copy = async () => {
    try { await navigator.clipboard.writeText(list.filter((i) => !done.has(i.key)).map((i) => `□ ${i.text}`).join('\n')); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {}
  };

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}><h2>🛒 장보기 목록</h2><button className="btn sm" onClick={onClose}>닫기</button></div>
      <p className="mute">만들 레시피를 고르면 재료가 합산돼요. 배수는 인분 늘리기/줄이기예요.</p>
      {!items.length && <div className="empty">저장된 음식 레시피가 없어요.</div>}
      {items.map((r) => (
        <div key={r.id} className="row" style={{ alignItems: 'center', marginBottom: 6 }}>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', flex: '1 1 160px', margin: 0 }}>
            <input type="checkbox" style={{ width: 'auto' }} checked={!!pick[r.id]} onChange={(e) => setPick((p) => { const n = { ...p }; if (e.target.checked) n[r.id] = 1; else delete n[r.id]; return n; })} />{r.title}
          </label>
          {pick[r.id] && FACTORS.map((f) => <button key={f} className={`chip${pick[r.id] === f ? ' on' : ''}`} style={{ minHeight: 28, padding: '2px 10px', fontSize: 13 }} onClick={() => setPick((p) => ({ ...p, [r.id]: f }))}>×{f}</button>)}
        </div>
      ))}
      {!!list.length && (
        <>
          <h2 style={{ marginTop: 14 }}>살 것 ({list.filter((i) => !done.has(i.key)).length}/{list.length})</h2>
          <ul style={{ listStyle: 'none', paddingLeft: 0 }}>
            {list.map((i) => (
              <li key={i.key} style={{ padding: '4px 0' }}>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: 0, textDecoration: done.has(i.key) ? 'line-through' : 'none', opacity: done.has(i.key) ? 0.5 : 1 }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={done.has(i.key)} onChange={() => toggle(i.key)} />{i.text}
                </label>
              </li>
            ))}
          </ul>
          <div className="row"><button className="btn sm primary" onClick={copy}>{copied ? '복사됨 ✓' : '남은 항목 복사'}</button><button className="btn sm" onClick={() => { setDone(new Set()); try { localStorage.removeItem(KEY); } catch {} }}>체크 초기화</button></div>
        </>
      )}
    </div>
  );
}
