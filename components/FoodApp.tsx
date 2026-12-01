'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { foodRepo, saveFood } from '@/lib/repo';
import { baseServings, formatQty, scaleLine } from '@/lib/scale';
import { mmss, timeLink } from '@/lib/youtube-id';
import type { FoodRecipe } from '@/lib/types';
import ShoppingList from './ShoppingList';
import DeductPanel from './DeductPanel';
import CookMode from './CookMode';
import { today } from '@/lib/dates';
import { newId, useCollection } from '@/lib/useCollection';
import type { CookLog, PantryItem } from '@/lib/types';
import YoutubeImport from './YoutubeImport';

type Draft = { id: string; title: string; category: string; servings: string; minutes: string; ingredients: string; steps: string; tags: string; memo: string; createdAt: string };
const blank = (): Draft => ({ id: '', title: '', category: '', servings: '1인분', minutes: '', ingredients: '', steps: '', tags: '', memo: '', createdAt: '' });
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const extra = (r?: FoodRecipe) => (r ? { summary: r.summary, difficulty: r.difficulty, tips: r.tips, storage: r.storage, source: r.source, sourceTitle: r.sourceTitle, channel: r.channel, thumb: r.thumb } : {});
const keepTimes = (r: FoodRecipe | undefined, n: number) => (r?.stepTimes && r.stepTimes.length === n ? { stepTimes: r.stepTimes } : {});
const FACTORS = [0.5, 1, 2, 3];
const scaledServings = (s: string, f: number) => (f === 1 ? s : s.replace(/\d+(?:\.\d+)?/, (m) => formatQty(Number(m) * f)));
const toDraft = (r: FoodRecipe): Draft => ({ ...r, minutes: r.minutes == null ? '' : String(r.minutes), ingredients: r.ingredients.join('\n'), steps: r.steps.join('\n'), tags: r.tags.join(', ') });

export default function FoodApp() {
  const [items, setItems] = useState<FoodRecipe[]>([]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [shop, setShop] = useState(false);
  const pantryC = useCollection<PantryItem>('pantry');
  const pantry = pantryC.items;
  const [deduct, setDeduct] = useState<{ recipe: FoodRecipe; factor: number } | null>(null);
  const logs = useCollection<CookLog>('cooklog');
  const [logFor, setLogFor] = useState<string | null>(null);
  const [logRate, setLogRate] = useState(4);
  const [logMemo, setLogMemo] = useState('');
  const [cook, setCook] = useState<FoodRecipe | null>(null);
  const [factor, setFactor] = useState(1); // 펼친 레시피의 인분 배수 (화면 표시용)

  const refresh = () => foodRepo.list().then(setItems).catch(() => setErr('불러오지 못했어요'));
  useEffect(() => { refresh(); }, []);

  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return items
      .filter((r) => !k || `${r.title} ${r.category} ${r.ingredients.join(' ')} ${r.tags.join(' ')} ${r.memo}`.toLowerCase().includes(k))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [items, q]);

  const save = async () => {
    if (!edit || !edit.title.trim()) return;
    setBusy(true); setErr('');
    try {
      const m = Number(edit.minutes);
      await saveFood({
        id: edit.id || Date.now().toString(36), title: edit.title.trim(), category: edit.category.trim(), servings: edit.servings.trim(),
        minutes: edit.minutes.trim() && Number.isFinite(m) ? m : null, ingredients: lines(edit.ingredients), steps: lines(edit.steps),
        tags: edit.tags.split(/[,\n]/).map((t) => t.trim()).filter(Boolean), memo: edit.memo.trim(), createdAt: edit.createdAt || new Date().toISOString(),
        ...extra(items.find((x) => x.id === edit.id)),
        ...keepTimes(items.find((x) => x.id === edit.id), lines(edit.steps).length),
      });
      await refresh(); setEdit(null);
    } catch { setErr('저장하지 못했어요'); } finally { setBusy(false); }
  };
  const f = (k: keyof Draft) => (e: { target: { value: string } }) => setEdit((d) => d && { ...d, [k]: e.target.value });

  return (
    <>
      <div className="top"><div className="top-in"><h1><Link href="/" aria-label="허브로" style={{ color: 'inherit', textDecoration: 'none' }}>←</Link> 🍳 음식 레시피</h1><small>{items.length}개</small></div></div>
      {cook && <CookMode recipe={cook} factor={factor} onClose={() => setCook(null)} />}
      <main>
        {err && <p className="hint warn">{err}</p>}
        {edit ? (
          <div className="card">
            <h2>{edit.id ? '레시피 수정' : '새 레시피'}</h2>
            <label htmlFor="ft">이름</label><input id="ft" value={edit.title} onChange={f('title')} placeholder="예: 계란 간장 볶음밥" />
            <div className="grid" style={{ marginTop: 12 }}>
              <div><label htmlFor="fc">분류</label><input id="fc" value={edit.category} onChange={f('category')} placeholder="한식, 간편식…" /></div>
              <div><label htmlFor="fm">조리시간(분)</label><input id="fm" inputMode="numeric" value={edit.minutes} onChange={f('minutes')} /></div>
            </div>
            <div style={{ marginTop: 12 }}><label htmlFor="fs">인분</label><input id="fs" value={edit.servings} onChange={f('servings')} /></div>
            <div style={{ marginTop: 12 }}><label htmlFor="fi">재료 (한 줄에 하나)</label><textarea id="fi" value={edit.ingredients} onChange={f('ingredients')} placeholder={'밥 1공기\n계란 2개\n간장 1T'} /></div>
            <div style={{ marginTop: 12 }}><label htmlFor="fst">만드는 순서 (한 줄에 한 단계)</label><textarea id="fst" value={edit.steps} onChange={f('steps')} /></div>
            <div style={{ marginTop: 12 }}><label htmlFor="ftg">태그 (쉼표로 구분)</label><input id="ftg" value={edit.tags} onChange={f('tags')} /></div>
            <div style={{ marginTop: 12 }}><label htmlFor="fme">메모</label><textarea id="fme" value={edit.memo} onChange={f('memo')} /></div>
            <div className="sp" />
            <div className="row"><button className="btn primary" disabled={busy || !edit.title.trim()} onClick={save}>저장</button><button className="btn" onClick={() => setEdit(null)}>취소</button></div>
          </div>
        ) : (
          <>
            <div className="search">
              <svg viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input type="search" placeholder="이름·재료·태그 검색" aria-label="검색" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="toolbar">
              <button className="btn sm" onClick={() => setShop(true)}>🛒 장보기</button>
              <button className="btn sm primary push" onClick={() => setEdit(blank())}>＋ 새 레시피</button>
            </div>
            {shop && <ShoppingList items={items} pantry={pantry} onClose={() => setShop(false)} />}
            <YoutubeImport defaultKind="food" onSaved={refresh} />
            {!items.length && <div className="empty card"><span className="empty-ic" aria-hidden>🍳</span><p>아직 저장한 레시피가 없어요.<br />직접 추가하거나 AI에게 저장을 부탁해보세요.</p></div>}
            {!!items.length && !list.length && <div className="empty">검색 결과가 없어요.</div>}
            {list.map((r) => (
              <div key={r.id} className="card item" onClick={() => { setOpen(open === r.id ? null : r.id); setFactor(1); }}>
                {r.thumb && <img src={r.thumb} alt="" loading="lazy" className="thumb" />}
                <h3>{r.title}</h3>
                <div className="mute">{[r.category, r.servings, r.minutes ? `${r.minutes}분` : '', r.difficulty].filter(Boolean).join(' · ') || ' '}</div>
                {r.summary && <p style={{ margin: '6px 0 0' }}>{r.summary}</p>}
                {(() => { const l = logs.items.filter((x) => x.recipeId === r.id).sort((a, b) => b.date.localeCompare(a.date)); return l.length ? <div className="mute" style={{ marginTop: 4 }}>🍽 {l.length}회 · 최근 {l[0].date.slice(5)} · 평균 ★{(l.reduce((a, x) => a + x.rating, 0) / l.length).toFixed(1)}{l[0].memo ? ` · “${l[0].memo}”` : ''}</div> : null; })()}
                {!!r.tags.length && <div className="chips" style={{ marginTop: 8, gap: 6 }}>{r.tags.map((t) => <span key={t} className="badge soft">#{t}</span>)}</div>}
                {open === r.id && (
                  <div onClick={(e) => e.stopPropagation()}>
                    <div className="row" style={{ marginTop: 12, alignItems: 'center' }}>
                      <span className="mute">인분 조절{baseServings(r.servings) ? ` (${scaledServings(r.servings, factor)})` : ''}</span>
                      {FACTORS.map((f) => <button key={f} className={`chip${factor === f ? ' on' : ''}`} style={{ minHeight: 28, padding: '2px 10px', fontSize: 13 }} onClick={() => setFactor(f)}>×{f}</button>)}
                    </div>
                    {!!r.ingredients.length && <><h2 style={{ marginTop: 12 }}>재료</h2><ul className="strat">{r.ingredients.map((x, i) => <li key={i}>{scaleLine(x, factor)}</li>)}</ul></>}
                    {!!r.steps.length && <><h2>순서</h2><ol className="strat">{r.steps.map((x, i) => <li key={i}>{x}{r.source && r.stepTimes?.[i] ? <> <a href={timeLink(r.source, r.stepTimes[i])} target="_blank" rel="noreferrer" className="mute">▶ {mmss(r.stepTimes[i])}</a></> : null}</li>)}</ol></>}
                    {r.storage && <p className="mute"><b>보관</b> {r.storage}</p>}
                    {!!r.tips?.length && <><h2>팁</h2><ul className="strat">{r.tips.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
                    {r.memo && <p>{r.memo}</p>}
                    {r.source && <p className="mute">출처 <a href={r.source} target="_blank" rel="noreferrer">{r.sourceTitle || r.source}</a>{r.channel ? ` · ${r.channel}` : ''}</p>}
                    {deduct?.recipe.id === r.id && <DeductPanel recipe={deduct.recipe} factor={deduct.factor} pantry={pantry} onSave={pantryC.save} onRemove={pantryC.remove} onClose={() => setDeduct(null)} />}
                    {logFor === r.id ? (
                      <div className="card flat" style={{ marginBottom: 8 }}>
                        <div className="row" style={{ alignItems: 'center' }}><span className="mute">별점</span>{[1, 2, 3, 4, 5].map((n) => <button key={n} className={`chip${logRate === n ? ' on' : ''}`} style={{ minHeight: 28, padding: '2px 10px' }} onClick={() => setLogRate(n)}>{n}</button>)}</div>
                        <input style={{ marginTop: 6 }} value={logMemo} onChange={(e) => setLogMemo(e.target.value)} placeholder="한 줄 메모 (다음엔 간을 약하게…)" />
                        <div className="row" style={{ marginTop: 6 }}>
                          <button className="btn sm primary" onClick={async () => { if (await logs.save({ id: newId(), date: today(), recipeId: r.id, title: r.title, rating: logRate, memo: logMemo.trim() })) { setLogFor(null); setLogMemo(''); setDeduct({ recipe: r, factor }); } }}>기록</button>
                          <button className="btn sm" onClick={() => setLogFor(null)}>취소</button>
                        </div>
                      </div>
                    ) : null}
                    <div className="row">
                      {!!r.steps.length && <button className="btn sm primary" onClick={() => setCook(r)}>👩‍🍳 조리 모드</button>}
                      <button className="btn sm" onClick={() => setLogFor(r.id)}>🍽 해먹었어요</button>
                      <button className="btn sm primary" onClick={() => setEdit(toDraft(r))}>수정</button>
                      <button className="btn sm danger" onClick={async () => { if (confirm('이 레시피를 삭제할까요?')) { await foodRepo.remove(r.id); await refresh(); } }}>삭제</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </>
        )}
      </main>
    </>
  );
}
