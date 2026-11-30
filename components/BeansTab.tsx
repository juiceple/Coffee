'use client';
import { useMemo, useState } from 'react';
import { fmt } from '@/lib/brew';
import { daysBetween, today } from '@/lib/dates';
import { newId, useCollection } from '@/lib/useCollection';
import type { Bean, Brew } from '@/lib/types';
import { Chip } from './Page';

const same = (a: string, b: string) => { const x = a.trim().toLowerCase(), y = b.trim().toLowerCase(); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };
/** 로스팅 후 경과일 → 상태 (대략적인 기준) */
export function stage(days: number): { text: string; color: string } {
  if (days < 0) return { text: '로스팅 예정', color: '' };
  if (days <= 3) return { text: '가스 빼는 중', color: '#f0ad4e' };
  if (days <= 7) return { text: '맛 올라오는 중', color: '#5bc0de' };
  if (days <= 28) return { text: '마시기 좋음', color: '#5cb85c' };
  if (days <= 45) return { text: '서서히 하락', color: '#f0ad4e' };
  return { text: '산패 주의', color: '#d9534f' };
}
const blank = (): Bean => ({ id: '', name: '', roaster: '', roastDate: '', boughtDate: today(), grams: 200, remaining: 200, price: 0, note: '' });
const brewLine = (b: Brew) => `${b.dripper} · ${b.dose}g:${b.water}g · ${b.temp}°C · 분쇄 ${b.grind || '-'}${b.steps.length ? ` · ${b.steps.map((s) => `${fmt(s.t)} ${s.g}g`).join('→')}` : ''}`;

export default function BeansTab({ brews, onReuse, onUse }: { brews: Brew[]; onReuse: (b: Brew) => void; onUse: (bean: Bean) => void }) {
  const { items, loaded, err, save, remove } = useCollection<Bean>('bean');
  const [e, setE] = useState<Bean | null>(null);

  const mine = (name: string) => brews.filter((b) => same(b.bean, name));
  const best = (l: Brew[]) => [...l].sort((a, b) => b.overall - a.overall || b.date.localeCompare(a.date))[0];
  // 원두별 베스트: 등록 여부와 상관없이 기록에 나온 원두 이름 전부
  const groups = useMemo(() => {
    const m = new Map<string, Brew[]>();
    for (const b of brews) { const k = b.bean.trim(); if (!k) continue; const key = [...m.keys()].find((x) => same(x, k)) ?? k; m.set(key, [...(m.get(key) ?? []), b]); }
    return [...m.entries()].map(([name, l]) => ({ name, l, top: best(l), avg: l.reduce((a, x) => a + x.overall, 0) / l.length })).sort((a, b) => b.l.length - a.l.length);
  }, [brews]);
  const set = (k: keyof Bean, num = false) => (ev: { target: { value: string } }) => setE((d) => d && { ...d, [k]: num ? Number(ev.target.value) || 0 : ev.target.value });

  return (
    <>
      {err && <p className="hint warn">{err}</p>}
      {e ? (
        <div className="card">
          <h2>{e.id ? '원두 수정' : '원두 추가'}</h2>
          <label>원두 이름</label><input value={e.name} onChange={set('name')} placeholder="예: 에티오피아 구지 우라가" />
          <div style={{ marginTop: 10 }}><label>로스터리</label><input value={e.roaster} onChange={set('roaster')} /></div>
          <div className="grid" style={{ marginTop: 10 }}>
            <div><label>로스팅 날짜</label><input type="date" value={e.roastDate} onChange={set('roastDate')} /></div>
            <div><label>구매일</label><input type="date" value={e.boughtDate} onChange={set('boughtDate')} /></div>
            <div><label>구매량(g)</label><input inputMode="numeric" value={e.grams || ''} onChange={(ev) => setE((d) => d && { ...d, grams: Number(ev.target.value) || 0, remaining: d.id ? d.remaining : Number(ev.target.value) || 0 })} /></div>
            <div><label>남은 양(g)</label><input inputMode="numeric" value={e.remaining || ''} onChange={set('remaining', true)} /></div>
            <div><label>가격(원)</label><input inputMode="numeric" value={e.price || ''} onChange={set('price', true)} /></div>
          </div>
          <div style={{ marginTop: 10 }}><label>메모</label><input value={e.note} onChange={set('note')} /></div>
          <div className="row" style={{ marginTop: 12 }}><button className="btn primary" disabled={!e.name.trim()} onClick={async () => { if (await save({ ...e, id: e.id || newId(), name: e.name.trim() })) setE(null); }}>저장</button><button className="btn" onClick={() => setE(null)}>취소</button></div>
        </div>
      ) : (
        <>
          <div className="row" style={{ marginBottom: 12 }}><button className="btn primary" onClick={() => setE(blank())}>＋ 원두 추가</button></div>
          {loaded && !items.length && <div className="empty card"><b>🫘</b>가진 원두를 등록하면 로스팅 후 경과일과 남은 양을 알려줘요.</div>}
          {items.map((x) => {
            const days = x.roastDate ? daysBetween(x.roastDate, today()) : null, st = days != null ? stage(days) : null;
            const l = mine(x.name), top = l.length ? best(l) : null, pct = x.grams > 0 ? Math.max(0, Math.min(100, (x.remaining / x.grams) * 100)) : 0;
            return (
              <div key={x.id} className="card item">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3>{x.name}</h3>
                  {st && <span className="chip" style={{ cursor: 'default', minHeight: 24, padding: '0 8px', fontSize: 12, borderColor: st.color, color: st.color || undefined }}>D+{days} · {st.text}</span>}
                </div>
                <div className="mute">{[x.roaster, x.price ? `${x.price.toLocaleString('ko-KR')}원` : '', l.length ? `추출 ${l.length}회` : ''].filter(Boolean).join(' · ')}</div>
                <div style={{ height: 8, background: 'var(--line)', borderRadius: 4, margin: '8px 0', overflow: 'hidden' }}><div style={{ width: `${pct}%`, height: '100%', background: x.remaining < 40 ? '#d9534f' : 'var(--accent)' }} /></div>
                <div className="mute">남은 양 {x.remaining}g / {x.grams}g{x.remaining > 0 && x.remaining < 40 ? ' — 곧 떨어져요' : ''}</div>
                {top && <div className="mute" style={{ marginTop: 4 }}>⭐ 최고 기록: {'★'.repeat(top.overall)} {brewLine(top)}</div>}
                <div className="row" style={{ marginTop: 8 }}>
                  {[10, 15, 20].map((g) => <Chip key={g} onClick={() => save({ ...x, remaining: Math.max(0, x.remaining - g) })}>−{g}g</Chip>)}
                  <button className="btn sm primary" onClick={() => onUse(x)}>이 원두로 추출</button>
                  <button className="btn sm" onClick={() => setE(x)}>수정</button>
                  <button className="btn sm danger" onClick={() => confirm('삭제할까요?') && remove(x.id)}>삭제</button>
                </div>
              </div>
            );
          })}

          {!!groups.length && (
            <>
              <h2 style={{ marginTop: 20 }}>원두별 베스트 레시피</h2>
              {groups.map((g) => (
                <div key={g.name} className="card item">
                  <div className="row" style={{ justifyContent: 'space-between' }}><h3>{g.name}</h3><span className="mute">{g.l.length}회 · 평균 ★{g.avg.toFixed(1)}</span></div>
                  <div className="mute">{'★'.repeat(g.top.overall)}{'☆'.repeat(5 - g.top.overall)} {brewLine(g.top)}</div>
                  {g.top.memo && <div className="mute">“{g.top.memo}”</div>}
                  <div className="row" style={{ marginTop: 6 }}><button className="btn sm primary" onClick={() => onReuse(g.top)}>이 레시피로 다시</button></div>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </>
  );
}
