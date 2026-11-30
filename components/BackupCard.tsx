'use client';
import { useState } from 'react';
import { ALL_KINDS, exportAll, importAll, kindName } from '@/lib/backup';

/** 전체 데이터(커피·음식·냉장고·식단·원두·생활)를 한 파일로 내보내고 가져온다. */
export default function BackupCard({ onDone }: { onDone?: () => void }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<string>) => { setBusy(true); setMsg(''); try { setMsg(await fn()); } catch (e) { setMsg(e instanceof Error ? e.message : '실패했어요'); } finally { setBusy(false); } };

  const out = () => run(async () => {
    const b = await exportAll();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(b, null, 1)], { type: 'application/json' }));
    a.download = `jachwi-hub-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    return `내보냈어요: ${ALL_KINDS.map((k) => `${kindName(k)} ${b.data[k]?.length ?? 0}`).join(' · ')}`;
  });
  const inp = (f: File | undefined) => f && run(async () => {
    let raw: unknown;
    try { raw = JSON.parse(await f.text()); } catch { throw new Error('올바른 JSON 파일이 아니에요'); }
    const r = await importAll(raw);
    onDone?.();
    const parts = ALL_KINDS.filter((k) => r[k]).map((k) => `${kindName(k)} ${r[k]}`);
    return parts.length ? `가져왔어요(같은 항목은 덮어씀): ${parts.join(' · ')}` : '가져올 데이터가 없었어요';
  });

  return (
    <details className="card flat" style={{ marginTop: 16 }}>
      <summary>백업 · 복원 (전체)</summary>
      <div className="dbody">
        <p className="mute">모든 종류의 데이터를 파일 하나로 저장해요. 기기를 바꾸거나 저장 방식(이 기기 ↔ 서버)을 옮길 때 쓰세요. 가져오면 같은 항목은 덮어써요.</p>
        <div className="row">
          <button className="btn primary" disabled={busy} onClick={out}>전체 내보내기</button>
          <label className="btn" style={{ cursor: 'pointer' }}>가져오기<input type="file" accept="application/json,.json" hidden disabled={busy} onChange={(e) => { inp(e.target.files?.[0]); e.target.value = ''; }} /></label>
        </div>
        {msg && <p className="hint">{msg}</p>}
      </div>
    </details>
  );
}
