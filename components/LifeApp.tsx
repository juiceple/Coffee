'use client';
import { useState } from 'react';
import { addDays, dday, ddayText, daysBetween, iso, label, nextMonthly, today } from '@/lib/dates';
import { newId, useCollection } from '@/lib/useCollection';
import type { Chore, Expense, Gear } from '@/lib/types';
import Page, { Chip } from './Page';

type Tab = 'expense' | 'chore' | 'gear';
const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;

/** 고정지출의 다음 결제일 */
export function nextDue(e: Expense): string | null {
  if (e.cycle === 'monthly') return e.day >= 1 && e.day <= 31 ? nextMonthly(e.day) : null;
  if (!e.date) return null;
  if (e.cycle === 'once') return e.date >= today() ? e.date : null;
  const [, m, d] = e.date.split('-').map(Number), y = new Date().getFullYear();
  for (const yy of [y, y + 1]) { const c = iso(new Date(yy, m - 1, Math.min(d, new Date(yy, m, 0).getDate()))); if (c >= today()) return c; }
  return null;
}
export const choreDue = (c: Chore) => (c.lastDone ? addDays(c.lastDone, c.everyDays || 1) : today());
export const gearReplaceDue = (g: Gear) => (g.replaceEveryDays > 0 ? addDays(g.lastReplaced || g.purchased || today(), g.replaceEveryDays) : null);

const tone = (d: number | null, soon = 3) => (d != null && d < 0 ? '4px solid #d9534f' : d != null && d <= soon ? '4px solid #f0ad4e' : undefined);

export default function LifeApp() {
  const [tab, setTab] = useState<Tab>('expense');
  return (
    <Page title="🏠 생활">
      <div className="row" style={{ marginBottom: 12 }}>
        <Chip on={tab === 'expense'} onClick={() => setTab('expense')}>💳 고정지출</Chip>
        <Chip on={tab === 'chore'} onClick={() => setTab('chore')}>🧹 집안일</Chip>
        <Chip on={tab === 'gear'} onClick={() => setTab('gear')}>📦 물건·소모품</Chip>
      </div>
      {tab === 'expense' && <Expenses />}
      {tab === 'chore' && <Chores />}
      {tab === 'gear' && <Gears />}
    </Page>
  );
}

function Expenses() {
  const { items, loaded, err, save, remove } = useCollection<Expense>('expense');
  const [e, setE] = useState<Expense | null>(null);
  const blank = (): Expense => ({ id: '', name: '', amount: 0, cycle: 'monthly', day: 1, date: '', category: '', note: '' });
  const monthly = items.reduce((a, x) => a + (x.cycle === 'monthly' ? x.amount : x.cycle === 'yearly' ? x.amount / 12 : 0), 0);
  const sorted = [...items].sort((a, b) => (nextDue(a) ?? '9999').localeCompare(nextDue(b) ?? '9999'));
  const set = (k: keyof Expense, num = false) => (ev: { target: { value: string } }) => setE((d) => d && { ...d, [k]: num ? Number(ev.target.value) || 0 : ev.target.value });
  return (
    <>
      {err && <p className="hint warn">{err}</p>}
      {e ? (
        <div className="card">
          <h2>{e.id ? '수정' : '고정지출 추가'}</h2>
          <label>이름</label><input value={e.name} onChange={set('name')} placeholder="월세, 넷플릭스…" />
          <div className="grid" style={{ marginTop: 10 }}>
            <div><label>금액(원)</label><input inputMode="numeric" value={e.amount || ''} onChange={set('amount', true)} /></div>
            <div><label>분류</label><input value={e.category} onChange={set('category')} placeholder="주거, 구독…" /></div>
          </div>
          <div style={{ marginTop: 10 }}><label>주기</label><div className="row">{[['monthly', '매월'], ['yearly', '매년'], ['once', '한 번']].map(([k, l]) => <Chip key={k} on={e.cycle === k} onClick={() => setE({ ...e, cycle: k })}>{l}</Chip>)}</div></div>
          <div style={{ marginTop: 10 }}>
            {e.cycle === 'monthly' ? <><label>매월 결제일 (1~31)</label><input inputMode="numeric" value={e.day || ''} onChange={set('day', true)} /></> : <><label>{e.cycle === 'yearly' ? '결제일 (연도는 무관, 월/일만 사용)' : '결제일'}</label><input type="date" value={e.date} onChange={set('date')} /></>}
          </div>
          <div style={{ marginTop: 10 }}><label>메모</label><input value={e.note} onChange={set('note')} /></div>
          <div className="row" style={{ marginTop: 12 }}><button className="btn primary" disabled={!e.name.trim()} onClick={async () => { await save({ ...e, id: e.id || newId(), name: e.name.trim() }); setE(null); }}>저장</button><button className="btn" onClick={() => setE(null)}>취소</button></div>
        </div>
      ) : (
        <>
          <div className="card"><div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}><div><div className="mute">월 고정지출 (연 결제는 12로 나눔)</div><h2 style={{ margin: 0 }}>{won(monthly)}</h2></div><button className="btn primary" onClick={() => setE(blank())}>＋ 추가</button></div></div>
          {loaded && !items.length && <div className="empty card"><b>💳</b>월세·관리비·구독료를 등록해 보세요.</div>}
          {sorted.map((x) => {
            const nd = nextDue(x), d = nd ? daysBetween(today(), nd) : null;
            return (
              <div key={x.id} className="card item" style={{ borderLeft: tone(d, 3) }}>
                <div className="row" style={{ justifyContent: 'space-between' }}><h3>{x.name}</h3><b>{won(x.amount)}</b></div>
                <div className="mute">{[x.category, x.cycle === 'monthly' ? `매월 ${x.day}일` : x.cycle === 'yearly' ? '매년' : '1회', nd ? `다음 ${label(nd)} ${ddayText(d)}` : '종료'].filter(Boolean).join(' · ')}</div>
                <div className="row" style={{ marginTop: 6 }}><button className="btn sm" onClick={() => setE(x)}>수정</button><button className="btn sm danger" onClick={() => confirm('삭제할까요?') && remove(x.id)}>삭제</button></div>
              </div>
            );
          })}
        </>
      )}
    </>
  );
}

function Chores() {
  const { items, loaded, err, save, remove } = useCollection<Chore>('chore');
  const [name, setName] = useState('');
  const [every, setEvery] = useState('7');
  const sorted = [...items].sort((a, b) => choreDue(a).localeCompare(choreDue(b)));
  return (
    <>
      {err && <p className="hint warn">{err}</p>}
      <div className="card">
        <h2>집안일 추가</h2>
        <div className="row"><input style={{ flex: '2 1 140px' }} value={name} onChange={(e) => setName(e.target.value)} placeholder="이불 빨래, 배수구 청소…" /><input style={{ flex: '1 1 80px' }} inputMode="numeric" value={every} onChange={(e) => setEvery(e.target.value)} aria-label="주기(일)" /><span className="mute" style={{ alignSelf: 'center' }}>일마다</span></div>
        <div className="row" style={{ marginTop: 8 }}>{[['3', '3일'], ['7', '매주'], ['14', '2주'], ['30', '매월'], ['90', '분기']].map(([v, l]) => <Chip key={v} on={every === v} onClick={() => setEvery(v)}>{l}</Chip>)}</div>
        <div className="row" style={{ marginTop: 8 }}><button className="btn primary" disabled={!name.trim()} onClick={async () => { await save({ id: newId(), name: name.trim(), everyDays: Number(every) || 7, lastDone: '', note: '' }); setName(''); }}>추가</button></div>
      </div>
      {loaded && !items.length && <div className="empty card"><b>🧹</b>주기가 있는 집안일을 등록하면 할 때를 알려줘요.</div>}
      {sorted.map((c) => {
        const d = dday(choreDue(c));
        return (
          <div key={c.id} className="card item" style={{ borderLeft: tone(d, 0) }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>{c.name}</h3><b>{d != null && d < 0 ? `${-d}일 밀림` : d === 0 ? '오늘!' : `${d}일 후`}</b>
            </div>
            <div className="mute">{c.everyDays}일마다 · {c.lastDone ? `마지막 ${label(c.lastDone)}` : '아직 안 함'}</div>
            <div className="row" style={{ marginTop: 6 }}><button className="btn sm primary" onClick={() => save({ ...c, lastDone: today() })}>✓ 했어요</button><button className="btn sm danger" onClick={() => confirm('삭제할까요?') && remove(c.id)}>삭제</button></div>
          </div>
        );
      })}
    </>
  );
}

function Gears() {
  const { items, loaded, err, save, remove } = useCollection<Gear>('gear');
  const [g, setG] = useState<Gear | null>(null);
  const blank = (): Gear => ({ id: '', name: '', purchased: today(), warranty: '', replaceEveryDays: 0, lastReplaced: '', location: '', note: '' });
  const set = (k: keyof Gear, num = false) => (ev: { target: { value: string } }) => setG((d) => d && { ...d, [k]: num ? Number(ev.target.value) || 0 : ev.target.value });
  const soon = (x: Gear) => Math.min(dday(x.warranty) ?? 9999, dday(gearReplaceDue(x) ?? undefined) ?? 9999);
  const sorted = [...items].sort((a, b) => soon(a) - soon(b));
  return (
    <>
      {err && <p className="hint warn">{err}</p>}
      {g ? (
        <div className="card">
          <h2>{g.id ? '수정' : '물건·소모품 추가'}</h2>
          <label>이름</label><input value={g.name} onChange={set('name')} placeholder="정수기 필터, 노트북, 면도날…" />
          <div className="grid" style={{ marginTop: 10 }}>
            <div><label>구매일</label><input type="date" value={g.purchased} onChange={set('purchased')} /></div>
            <div><label>보증 만료일</label><input type="date" value={g.warranty} onChange={set('warranty')} /></div>
            <div><label>교체 주기(일, 소모품만)</label><input inputMode="numeric" value={g.replaceEveryDays || ''} onChange={set('replaceEveryDays', true)} /></div>
            <div><label>마지막 교체일</label><input type="date" value={g.lastReplaced} onChange={set('lastReplaced')} /></div>
          </div>
          <div style={{ marginTop: 10 }}><label>위치 / 메모</label><input value={g.location} onChange={set('location')} placeholder="보증서는 서랍 2번째 칸" /></div>
          <div className="row" style={{ marginTop: 12 }}><button className="btn primary" disabled={!g.name.trim()} onClick={async () => { await save({ ...g, id: g.id || newId(), name: g.name.trim() }); setG(null); }}>저장</button><button className="btn" onClick={() => setG(null)}>취소</button></div>
        </div>
      ) : (
        <>
          <div className="row" style={{ marginBottom: 12 }}><button className="btn primary" onClick={() => setG(blank())}>＋ 추가</button></div>
          {loaded && !items.length && <div className="empty card"><b>📦</b>보증서·소모품 교체 시기를 기록해 두세요.</div>}
          {sorted.map((x) => {
            const w = dday(x.warranty), rd = gearReplaceDue(x), r = rd ? dday(rd) : null;
            return (
              <div key={x.id} className="card item" style={{ borderLeft: tone(Math.min(w ?? 9999, r ?? 9999), 14) }}>
                <h3>{x.name}</h3>
                <div className="mute">{[x.purchased && `구매 ${x.purchased}`, w != null && `보증 ${w < 0 ? '만료' : ddayText(w)}`, r != null && `교체 ${r < 0 ? `${-r}일 지남` : ddayText(r)}`, x.location].filter(Boolean).join(' · ')}</div>
                <div className="row" style={{ marginTop: 6 }}>
                  {rd && <button className="btn sm primary" onClick={() => save({ ...x, lastReplaced: today() })}>🔄 교체했어요</button>}
                  <button className="btn sm" onClick={() => setG(x)}>수정</button><button className="btn sm danger" onClick={() => confirm('삭제할까요?') && remove(x.id)}>삭제</button>
                </div>
              </div>
            );
          })}
        </>
      )}
    </>
  );
}
