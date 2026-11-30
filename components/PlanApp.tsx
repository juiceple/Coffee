'use client';
import { useEffect, useMemo, useState } from 'react';
import { addDays, label, today, weekStart } from '@/lib/dates';
import { foodRepo } from '@/lib/repo';
import { newId, useCollection } from '@/lib/useCollection';
import type { CookLog, FoodRecipe, PantryItem, PlanEntry } from '@/lib/types';
import Page, { Chip } from './Page';
import ShoppingList from './ShoppingList';

const SLOTS = ['아침', '점심', '저녁'];

export default function PlanApp() {
  const plan = useCollection<PlanEntry>('plan');
  const logs = useCollection<CookLog>('cooklog');
  const pantry = useCollection<PantryItem>('pantry').items;
  const [recipes, setRecipes] = useState<FoodRecipe[]>([]);
  const [start, setStart] = useState(weekStart(today()));
  const [adding, setAdding] = useState<string | null>(null); // 날짜
  const [slot, setSlot] = useState('저녁');
  const [rid, setRid] = useState('');
  const [free, setFree] = useState('');
  const [shop, setShop] = useState(false);
  useEffect(() => { foodRepo.list().then((l) => { setRecipes(l); setRid((p) => p || l[0]?.id || ''); }).catch(() => {}); }, []);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const week = plan.items.filter((e) => e.date >= days[0] && e.date <= days[6]);
  const pick = useMemo(() => { const m: Record<string, number> = {}; for (const e of week) if (e.recipeId) m[e.recipeId] = (m[e.recipeId] ?? 0) + 1; return m; }, [week]);

  const add = async () => {
    if (!adding) return;
    const r = recipes.find((x) => x.id === rid);
    const title = free.trim() || r?.title || '';
    if (!title) return;
    await plan.save({ id: newId(), date: adding, slot, recipeId: free.trim() ? '' : rid, recipeTitle: title, note: '' });
    setAdding(null); setFree('');
  };
  const cooked = (e: PlanEntry) => logs.save({ id: newId(), date: e.date, recipeId: e.recipeId, title: e.recipeTitle, rating: 4, memo: '' });

  if (shop) return <Page title="🛒 이번 주 장보기"><ShoppingList items={recipes} pantry={pantry} initialPick={pick} onClose={() => setShop(false)} /></Page>;
  return (
    <Page title="📅 식단" sub={`${label(days[0])} ~ ${label(days[6])}`}>
      {plan.err && <p className="hint warn">{plan.err}</p>}
      <div className="row" style={{ marginBottom: 12, alignItems: 'center' }}>
        <button className="btn sm" onClick={() => setStart(addDays(start, -7))}>← 지난주</button>
        <button className="btn sm" onClick={() => setStart(weekStart(today()))}>이번주</button>
        <button className="btn sm" onClick={() => setStart(addDays(start, 7))}>다음주 →</button>
        <button className="btn sm primary" style={{ marginLeft: 'auto' }} disabled={!Object.keys(pick).length} onClick={() => setShop(true)}>🛒 이 주 장보기</button>
      </div>
      {!recipes.length && <p className="hint">음식 탭에 레시피를 저장하면 여기서 골라 식단을 짤 수 있어요. (직접 입력도 가능)</p>}
      {days.map((d) => {
        const es = week.filter((e) => e.date === d).sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
        return (
          <div key={d} className="card" style={{ borderLeft: d === today() ? '4px solid var(--accent)' : undefined }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <b>{label(d)}</b><button className="btn sm" onClick={() => setAdding(adding === d ? null : d)}>＋ 추가</button>
            </div>
            {es.map((e) => {
              const done = logs.items.some((l) => l.date === e.date && l.title === e.recipeTitle);
              return (
                <div key={e.id} className="row" style={{ alignItems: 'center', padding: '4px 0' }}>
                  <span className="chip" style={{ cursor: 'default', minHeight: 24, padding: '0 8px', fontSize: 12 }}>{e.slot}</span>
                  <span style={{ flex: 1, textDecoration: done ? 'line-through' : 'none' }}>{e.recipeTitle}</span>
                  {!done && <button className="btn sm" onClick={() => cooked(e)}>🍽 먹음</button>}
                  <button className="btn sm danger" aria-label="삭제" onClick={() => plan.remove(e.id)}>✕</button>
                </div>
              );
            })}
            {adding === d && (
              <div style={{ marginTop: 8 }}>
                <div className="row">{SLOTS.map((s) => <Chip key={s} on={slot === s} onClick={() => setSlot(s)}>{s}</Chip>)}</div>
                {!!recipes.length && <select style={{ marginTop: 8 }} value={rid} onChange={(e) => { setRid(e.target.value); setFree(''); }}>{recipes.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select>}
                <input style={{ marginTop: 8 }} value={free} onChange={(e) => setFree(e.target.value)} placeholder="또는 직접 입력 (외식, 배달…)" />
                <div className="row" style={{ marginTop: 8 }}><button className="btn sm primary" onClick={add}>추가</button><button className="btn sm" onClick={() => setAdding(null)}>취소</button></div>
              </div>
            )}
          </div>
        );
      })}
    </Page>
  );
}
