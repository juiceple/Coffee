'use client';
import { useState } from 'react';
import { AUTH_EVENT, tokenStore } from '@/lib/repo';
import { addDays, today } from '@/lib/dates';
import { newId } from '@/lib/useCollection';
import type { PantryItem } from '@/lib/types';

type Row = { on: boolean; name: string; qty: string; days: string; location: string };

/** 사진을 긴 변 1280px JPEG 로 줄여 base64 로 만든다 (업로드 크기·AI 비용 절감). */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82).split(',')[1];
}

/** 영수증·장 본 사진 → AI가 식재료를 읽어 냉장고에 한꺼번에 추가. 추가 전에 목록을 고칠 수 있다. */
export default function ReceiptImport({ onSave }: { onSave: (p: PantryItem) => Promise<boolean> }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [needToken, setNeedToken] = useState(false);
  const [token, setToken] = useState('');

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (token.trim()) tokenStore.set(token.trim());
    setBusy(true); setErr(''); setRows(null); setNeedToken(false);
    try {
      const image = await shrink(file);
      const res = await fetch('/api/receipt', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenStore.get()}` }, body: JSON.stringify({ image, mime: 'image/jpeg' }) });
      if (res.status === 401) { tokenStore.clear(); window.dispatchEvent(new Event(AUTH_EVENT)); setNeedToken(true); throw new Error('HUB_TOKEN이 필요해요. 아래에 입력 후 다시 선택해주세요'); }
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? `요청 실패 (${res.status})`);
      const items = (j.items ?? []) as { name: string; qty: string; shelfLifeDays: number; location: string }[];
      if (!items.length) throw new Error('사진에서 식재료를 찾지 못했어요. 글자가 잘 보이게 다시 찍어보세요');
      setRows(items.map((x) => ({ on: true, name: x.name, qty: x.qty, days: String(x.shelfLifeDays), location: x.location })));
    } catch (e) { setErr(e instanceof Error ? e.message : '읽지 못했어요'); } finally { setBusy(false); }
  };

  const add = async () => {
    if (!rows) return;
    setBusy(true); setErr('');
    const left: Row[] = [];
    for (const r of rows) {
      if (!r.on || !r.name.trim()) continue;
      const d = Number(r.days);
      const ok = await onSave({ id: newId(), name: r.name.trim(), qty: r.qty.trim(), expiry: Number.isFinite(d) && d > 0 ? addDays(today(), Math.round(d)) : '', location: r.location, note: '영수증', addedAt: today() });
      if (!ok) left.push(r);
    }
    setBusy(false);
    if (left.length) { setRows(left); setErr(`${left.length}개를 저장하지 못했어요. 남은 항목으로 다시 시도해주세요`); } else setRows(null);
  };
  const set = (i: number, p: Partial<Row>) => setRows((r) => r && r.map((x, k) => (k === i ? { ...x, ...p } : x)));

  return (
    <div className="card">
      <h2>🧾 영수증·장 본 사진으로 추가</h2>
      <p className="mute">마트 영수증이나 장 본 사진을 찍으면 AI가 재료를 읽어 줘요. 유통기한은 보관 일수로 추정한 값이니 확인 후 추가하세요.</p>
      <label className="btn primary" style={{ display: 'inline-block', cursor: busy ? 'default' : 'pointer' }}>
        {busy && !rows ? '읽는 중…' : '📷 사진 선택/촬영'}
        <input type="file" accept="image/*" capture="environment" hidden disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {needToken && <input type="password" style={{ marginTop: 8 }} value={token} onChange={(e) => setToken(e.target.value)} placeholder="HUB_TOKEN" aria-label="HUB_TOKEN" />}
      {err && <p className="hint warn">{err}</p>}
      {rows && (
        <>
          <div style={{ marginTop: 10 }}>
            {rows.map((r, i) => (
              <div key={i} className="row" style={{ alignItems: 'center', marginBottom: 6 }}>
                <input type="checkbox" style={{ width: 'auto' }} checked={r.on} onChange={(e) => set(i, { on: e.target.checked })} aria-label="추가" />
                <input style={{ flex: '2 1 110px' }} value={r.name} onChange={(e) => set(i, { name: e.target.value })} aria-label="이름" />
                <input style={{ flex: '1 1 70px' }} value={r.qty} onChange={(e) => set(i, { qty: e.target.value })} aria-label="수량" />
                <input style={{ flex: '0 1 64px' }} inputMode="numeric" value={r.days} onChange={(e) => set(i, { days: e.target.value })} aria-label="보관 일수" />
                <span className="mute">일</span>
              </div>
            ))}
          </div>
          <div className="row"><button className="btn primary" disabled={busy} onClick={add}>선택한 {rows.filter((r) => r.on).length}개 냉장고에 추가</button><button className="btn" onClick={() => setRows(null)}>버리기</button></div>
        </>
      )}
    </div>
  );
}
