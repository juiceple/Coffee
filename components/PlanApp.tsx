'use client';
import { useEffect, useMemo, useState } from 'react';
import { addDays, label, today, weekStart } from '@/lib/dates';
import { foodRepo } from '@/lib/repo';
import { newId, useCollection } from '@/lib/useCollection';
import type { CookLog, FoodRecipe, PantryItem, PlanEntry } from '@/lib/types';
import Page, { Badge, Chip } from './Page';
import ShoppingList from './ShoppingList';
import DeductPanel from './DeductPanel';

const SLOTS = ['아침', '점심', '저녁'];

export default function PlanApp() {
  const plan = useCollection<PlanEntry>('plan');
  const logs = useCollection<CookLog>('cooklog');
  const pantryC = useCollection<PantryItem>('pantry');
  const pantry = pantryC.items;
  const [deduct, setDeduct] = useState<{ entry: string; recipe: FoodRecipe } | null>(null);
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
    if (await plan.save({ id: newId(), date: adding, slot, recipeId: free.trim() ? '' : rid, recipeTitle: title, note: '' })) { setAdding(null); setFree(''); }
  };
  const cooked = async (e: PlanEntry) => { const ok = await logs.save({ id: newId(), date: e.date, recipeId: e.recipeId, title: e.recipeTitle, rating: 4, memo: '', planId: e.id }); const r = recipes.find((x) => x.id === e.recipeId); if (ok && r) setDeduct({ entry: e.id, recipe: r }); };

  if (shop) return <Page title="🛒 이번 주 장보기"><ShoppingList items={recipes} pantry={pantry} initialPick={pick} onClose={() => setShop(false)} /></Page>;
  return (
    <Page title="📅 식단" sub={`${label(days[0])} ~ ${label(days[6])}`}>
      {plan.err && <p className="hint warn">{plan.err}</p>}
      <div className="toolbar">
        <button className="btn sm" onClick={() => setStart(addDays(start, -7))}>← 지난주</button>
        <button className="btn sm" onClick={() => setStart(weekStart(today()))}>이번주</button>
        <button className="btn sm" onClick={() => setStart(addDays(start, 7))}>다음주 →</button>
        <button className="btn sm primary push" disabled={!Object.keys(pick).length} onClick={() => setShop(true)}>🛒 이 주 장보기</button>
      </div>
      {!recipes.length && <p className="hint">음식 탭에 레시피를 저장하면 여기서 골라 식단을 짤 수 있어요. (직접 입력도 가능)</p>}
      <div className="week">
      {days.map((d) => {
        const es = week.filter((e) => e.date === d).sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
        const m = label(d).match(/^(.+)\((.+)\)$/);
        const isToday = d === today();
        return (
          <section key={d} className={`card day${isToday ? ' today' : ''}`}>
            <div className="day-head">
              <div className="day-title"><span className="dow">{m?.[2]}</span><span className="dnum">{m?.[1]}</span>{isToday && <Badge>오늘</Badge>}</div>
              <button className="btn sm icon" aria-label={`${label(d)} 식단 추가`} onClick={() => setAdding(adding === d ? null : d)}>＋</button>
            </div>
            {!es.length && adding !== d && <p className="day-empty">비어 있어요</p>}
            {es.map((e) => {
              const done = logs.items.some((l) => l.planId === e.id);
              return (
                <div key={e.id}>
                <div className="meal">
                  <span className={`slot s${Math.max(0, SLOTS.indexOf(e.slot))}`}>{e.slot}</span>
                  <span className="meal-t" style={{ textDecoration: done ? 'line-through' : 'none', opacity: done ? .55 : 1 }}>{e.recipeTitle}</span>
                  {!done && <button className="btn sm" onClick={() => cooked(e)}>🍽 먹음</button>}
                  <button className="btn sm icon danger" aria-label="삭제" onClick={() => plan.remove(e.id)}>✕</button>
                </div>
                {deduct?.entry === e.id && <DeductPanel recipe={deduct.recipe} factor={1} pantry={pantry} onSave={pantryC.save} onRemove={pantryC.remove} onClose={() => setDeduct(null)} />}
                </div>
              );
            })}
            {adding === d && (
              <div className="addbox">
                <div className="chips">{SLOTS.map((s) => <Chip key={s} on={slot === s} onClick={() => setSlot(s)}>{s}</Chip>)}</div>
                {!!recipes.length && <select value={rid} onChange={(e) => { setRid(e.target.value); setFree(''); }}>{recipes.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select>}
                <input value={free} onChange={(e) => setFree(e.target.value)} placeholder="또는 직접 입력 (외식, 배달…)" />
                <div className="row"><button className="btn sm primary" onClick={add}>추가</button><button className="btn sm" onClick={() => setAdding(null)}>취소</button></div>
              </div>
            )}
          </section>
        );
      })}
      </div>
    </Page>
  );
}
