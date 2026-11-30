'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AUTH_EVENT, repo, saveFood, tokenStore } from '@/lib/repo';
import type { Brew, FoodRecipe } from '@/lib/types';

type Saved = { kind: 'food' | 'coffee'; title: string };

/** 유튜브 링크 → 자막 추출 → AI가 레시피 정리 → 바로 저장. */
export default function YoutubeImport({ onSaved }: { onSaved?: () => void }) {
  const [url, setUrl] = useState('');
  const [kind, setKind] = useState<'auto' | 'food' | 'coffee'>('auto');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState<Saved | null>(null);
  const [needToken, setNeedToken] = useState(false);
  const [token, setToken] = useState('');

  const run = async () => {
    if (!url.trim() || busy) return;
    if (token.trim()) tokenStore.set(token.trim());
    setBusy(true); setErr(''); setSaved(null);
    try {
      const res = await fetch('/api/import-youtube', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenStore.get()}` }, body: JSON.stringify({ url: url.trim(), kind }) });
      if (res.status === 401) { tokenStore.clear(); window.dispatchEvent(new Event(AUTH_EVENT)); setNeedToken(true); throw new Error('HUB_TOKEN이 필요해요. 아래에 입력 후 다시 눌러주세요'); }
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? `요청 실패 (${res.status})`);
      if (j.kind === 'food') { const r = j.recipe as FoodRecipe; await saveFood(r); setSaved({ kind: 'food', title: r.title }); }
      else { const b = j.recipe as Brew; await repo.add(b); setSaved({ kind: 'coffee', title: b.bean }); }
      setUrl(''); onSaved?.();
    } catch (e) { setErr(e instanceof Error ? e.message : '가져오지 못했어요'); } finally { setBusy(false); }
  };

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h2>▶ 유튜브에서 레시피 가져오기</h2>
      <p className="mute">영상 링크를 붙여넣으면 자막을 읽어 레시피를 정리해 자동으로 저장해요. (자막이 있는 영상만)</p>
      <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" aria-label="유튜브 링크" inputMode="url" onKeyDown={(e) => e.key === 'Enter' && run()} />
      <div className="row" style={{ marginTop: 8 }}>
        {(['auto', 'food', 'coffee'] as const).map((k) => (
          <button key={k} className={`chip${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{k === 'auto' ? '자동 판별' : k === 'food' ? '🍳 음식' : '☕ 커피'}</button>
        ))}
        <button className="btn primary" style={{ flex: '0 0 auto' }} disabled={busy || !url.trim()} onClick={run}>{busy ? '분석 중… (최대 1분)' : '가져오기'}</button>
      </div>
      {needToken && <input type="password" style={{ marginTop: 8 }} value={token} onChange={(e) => setToken(e.target.value)} placeholder="HUB_TOKEN" aria-label="HUB_TOKEN" />}
      {err && <p className="hint warn">{err}</p>}
      {saved && <p className="hint">✅ “{saved.title}” 저장 완료 → <Link href={saved.kind === 'food' ? '/food' : '/coffee'}>{saved.kind === 'food' ? '음식 레시피' : '커피'}에서 보기</Link></p>}
    </div>
  );
}
