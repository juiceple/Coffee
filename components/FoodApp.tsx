'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { foodRepo, saveFood } from '@/lib/repo';
import type { FoodRecipe } from '@/lib/types';

type Draft = { id: string; title: string; category: string; servings: string; minutes: string; ingredients: string; steps: string; tags: string; memo: string; createdAt: string };
const blank = (): Draft => ({ id: '', title: '', category: '', servings: '1인분', minutes: '', ingredients: '', steps: '', tags: '', memo: '', createdAt: '' });
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const extra = (r?: FoodRecipe) => (r ? { summary: r.summary, difficulty: r.difficulty, tips: r.tips, storage: r.storage, source: r.source } : {});
const toDraft = (r: FoodRecipe): Draft => ({ ...r, minutes: r.minutes == null ? '' : String(r.minutes), ingredients: r.ingredients.join('\n'), steps: r.steps.join('\n'), tags: r.tags.join(', ') });

export default function FoodApp() {
  const [items, setItems] = useState<FoodRecipe[]>([]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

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
      });
      await refresh(); setEdit(null);
    } catch { setErr('저장하지 못했어요'); } finally { setBusy(false); }
  };
  const f = (k: keyof Draft) => (e: { target: { value: string } }) => setEdit((d) => d && { ...d, [k]: e.target.value });

  return (
    <>
      <div className="top"><div className="top-in"><h1><Link href="/" aria-label="허브로" style={{ color: 'inherit', textDecoration: 'none' }}>←</Link> 🍳 음식 레시피</h1><small>{items.length}개</small></div></div>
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
            <div className="row" style={{ marginBottom: 12 }}>
              <input style={{ flex: '1 1 160px' }} placeholder="이름·재료·태그 검색" aria-label="검색" value={q} onChange={(e) => setQ(e.target.value)} />
              <button className="btn primary" style={{ flex: '0 0 auto' }} onClick={() => setEdit(blank())}>＋ 새 레시피</button>
            </div>
            {!items.length && <div className="empty card"><b>🍳</b>아직 저장한 레시피가 없어요.<br />직접 추가하거나 AI에게 저장을 부탁해보세요.</div>}
            {!!items.length && !list.length && <div className="empty">검색 결과가 없어요.</div>}
            {list.map((r) => (
              <div key={r.id} className="card item" onClick={() => setOpen(open === r.id ? null : r.id)}>
                <h3>{r.title}</h3>
                <div className="mute">{[r.category, r.servings, r.minutes ? `${r.minutes}분` : '', r.difficulty].filter(Boolean).join(' · ') || ' '}</div>
                {r.summary && <p style={{ margin: '6px 0 0' }}>{r.summary}</p>}
                {!!r.tags.length && <div style={{ marginTop: 6 }}>{r.tags.map((t) => <span key={t} className="chip" style={{ cursor: 'default', minHeight: 28, padding: '2px 10px', fontSize: 13 }}>{t}</span>)}</div>}
                {open === r.id && (
                  <div onClick={(e) => e.stopPropagation()}>
                    {!!r.ingredients.length && <><h2 style={{ marginTop: 12 }}>재료</h2><ul className="strat">{r.ingredients.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
                    {!!r.steps.length && <><h2>순서</h2><ol className="strat">{r.steps.map((x, i) => <li key={i}>{x}</li>)}</ol></>}
                    {r.storage && <p className="mute"><b>보관</b> {r.storage}</p>}
                    {!!r.tips?.length && <><h2>팁</h2><ul className="strat">{r.tips.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
                    {r.memo && <p>{r.memo}</p>}
                    {r.source && <p className="mute">출처 <a href={r.source} target="_blank" rel="noreferrer">{r.source}</a></p>}
                    <div className="row">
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
