'use client';
import { useMemo, useState } from 'react';
import { dday, ddayText, today } from '@/lib/dates';
import { suggestMeals } from '@/lib/meals';
import { foodRepo } from '@/lib/repo';
import { newId, useCollection } from '@/lib/useCollection';
import type { FoodRecipe, PantryItem } from '@/lib/types';
import { useEffect } from 'react';
import Page, { Chip } from './Page';
import ReceiptImport from './ReceiptImport';

const LOCS = ['냉장', '냉동', '실온'];
const blank = (): PantryItem => ({ id: '', name: '', qty: '', expiry: '', location: '냉장', note: '', addedAt: '' });

export default function PantryApp() {
  const { items, loaded, err, save, remove } = useCollection<PantryItem>('pantry');
  const [recipes, setRecipes] = useState<FoodRecipe[]>([]);
  const [edit, setEdit] = useState<PantryItem | null>(null);
  const [loc, setLoc] = useState('전체');
  const [bulk, setBulk] = useState('');
  useEffect(() => { foodRepo.list().then(setRecipes).catch(() => {}); }, []);

  const sorted = useMemo(() => [...items].filter((i) => loc === '전체' || i.location === loc).sort((a, b) => (dday(a.expiry) ?? 9999) - (dday(b.expiry) ?? 9999)), [items, loc]);
  const sug = useMemo(() => suggestMeals(recipes, items), [recipes, items]);
  const ready = sug.filter((s) => !s.missing.length), near = sug.filter((s) => s.missing.length > 0 && s.missing.length <= 2);

  const addBulk = async () => {
    const names = bulk.split(/[\n,]/).map((x) => x.trim()).filter(Boolean);
    const failed: string[] = [];
    for (const name of names) if (!(await save({ ...blank(), id: newId(), name, addedAt: today() }))) failed.push(name);
    setBulk(failed.join(', ')); // 실패한 것만 남겨 다시 시도할 수 있게
  };
  const f = (k: keyof PantryItem) => (e: { target: { value: string } }) => setEdit((d) => d && { ...d, [k]: e.target.value });

  return (
    <Page title="🧊 냉장고" sub={`${items.length}개`}>
      {err && <p className="hint warn">{err}</p>}
      {edit && (
        <div className="card">
          <h2>{edit.id ? '재료 수정' : '재료 추가'}</h2>
          <label>이름</label><input value={edit.name} onChange={f('name')} placeholder="예: 대파" />
          <div className="grid" style={{ marginTop: 10 }}>
            <div><label>수량</label><input value={edit.qty} onChange={f('qty')} placeholder="2대" /></div>
            <div><label>유통기한</label><input type="date" value={edit.expiry} onChange={f('expiry')} /></div>
          </div>
          <div style={{ marginTop: 10 }}><label>보관</label><div className="row">{LOCS.map((l) => <Chip key={l} on={edit.location === l} onClick={() => setEdit((d) => d && { ...d, location: l })}>{l}</Chip>)}</div></div>
          <div style={{ marginTop: 10 }}><label>메모</label><input value={edit.note} onChange={f('note')} /></div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn primary" disabled={!edit.name.trim()} onClick={async () => { if (await save({ ...edit, id: edit.id || newId(), name: edit.name.trim(), addedAt: edit.addedAt || today() })) setEdit(null); }}>저장</button>
            <button className="btn" onClick={() => setEdit(null)}>취소</button>
          </div>
        </div>
      )}

      {!edit && (
        <>
          <div className="card">
            <h2>🍽 오늘 뭐 해먹지</h2>
            {!recipes.length && <p className="mute">음식 탭에 레시피를 저장하면 가진 재료로 만들 수 있는 요리를 추천해요.</p>}
            {!!recipes.length && !items.length && <p className="mute">아래에 재료를 먼저 넣어 주세요.</p>}
            {!!items.length && !!recipes.length && !sug.length && <p className="mute">지금 재료와 겹치는 레시피가 아직 없어요.</p>}
            {!!ready.length && <><b>지금 바로 가능</b>{ready.slice(0, 5).map((s) => <Row key={s.recipe.id} s={s} />)}</>}
            {!!near.length && <><b style={{ display: 'block', marginTop: 10 }}>한두 가지만 사면 가능</b>{near.slice(0, 6).map((s) => <Row key={s.recipe.id} s={s} />)}</>}
          </div>

          <ReceiptImport onSave={save} />

          <div className="card">
            <h2>재료 빠르게 추가</h2>
            <textarea rows={2} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder="쉼표나 줄바꿈으로 여러 개: 계란, 대파, 두부" />
            <div className="row" style={{ marginTop: 8 }}><button className="btn primary" disabled={!bulk.trim()} onClick={addBulk}>추가</button><button className="btn" onClick={() => setEdit(blank())}>상세 입력</button></div>
          </div>

          <div className="row" style={{ margin: '12px 0' }}>{['전체', ...LOCS].map((l) => <Chip key={l} on={loc === l} onClick={() => setLoc(l)}>{l}</Chip>)}</div>
          {loaded && !sorted.length && <div className="empty card"><b>🧊</b>재료가 없어요.</div>}
          {sorted.map((i) => {
            const d = dday(i.expiry);
            return (
              <div key={i.id} className="card item" style={{ borderLeft: d != null && d <= 3 ? '4px solid #d9534f' : undefined }}>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3>{i.name}{i.qty ? <span className="mute"> · {i.qty}</span> : null}</h3>
                  <span className="mute">{i.location}{d != null ? ` · ${ddayText(d)}` : ''}{d != null && d < 0 ? ' 지남' : ''}</span>
                </div>
                {i.note && <div className="mute">{i.note}</div>}
                <div className="row" style={{ marginTop: 6 }}>
                  <button className="btn sm" onClick={() => setEdit(i)}>수정</button>
                  <button className="btn sm danger" onClick={() => remove(i.id)}>다 먹음/버림</button>
                </div>
              </div>
            );
          })}
        </>
      )}
    </Page>
  );
}

function Row({ s }: { s: ReturnType<typeof suggestMeals>[number] }) {
  return (
    <div style={{ padding: '6px 0' }}>
      <b>{s.recipe.title}</b> <span className="mute">{s.have.length}/{s.total} 보유</span>
      {!!s.expiring.length && <span className="chip" style={{ cursor: 'default', minHeight: 24, padding: '0 8px', fontSize: 12, marginLeft: 6 }}>⏰ {s.expiring.join(', ')} 임박</span>}
      {!!s.missing.length && <div className="mute">부족: {s.missing.join(', ')}</div>}
    </div>
  );
}
