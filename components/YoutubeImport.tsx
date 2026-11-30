'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AUTH_EVENT, foodRepo, repo, saveFood, tokenStore } from '@/lib/repo';
import { classifyUrl, extractVideoId } from '@/lib/youtube-id';
import type { Brew, FoodRecipe } from '@/lib/types';
import RecipePreview, { type Imported } from './RecipePreview';

type Row = { url: string; state: 'wait' | 'run' | 'saved' | 'dup' | 'fail'; msg?: string; kind?: 'food' | 'coffee'; title?: string; brew?: Brew };
type Hint = 'auto' | 'food' | 'coffee';

async function post(body: unknown) {
  const res = await fetch('/api/import-youtube', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenStore.get()}` }, body: JSON.stringify(body) });
  if (res.status === 401) { tokenStore.clear(); window.dispatchEvent(new Event(AUTH_EVENT)); throw new Error('AUTH'); }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error ?? `요청 실패 (${res.status})`);
  return j;
}

/** 유튜브 링크(여러 개 · 재생목록 · 채널 가능) → 자막 → AI가 상세 레시피 정리 → 저장.
 *  이미 저장한 영상은 건너뛰고(크레딧 절약), 영상 1개일 때는 저장 전에 미리보기·수정할 수 있다. */
export default function YoutubeImport({ onSaved, defaultKind = 'auto', onStartBrew }: { onSaved?: () => void; defaultKind?: Hint; onStartBrew?: (b: Brew) => void }) {
  const [text, setText] = useState('');
  const [kind, setKind] = useState<Hint>(defaultKind);
  const [limit, setLimit] = useState(10);
  const [preview, setPreview] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [needToken, setNeedToken] = useState(false);
  const [token, setToken] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [draft, setDraft] = useState<{ url: string; data: Imported } | null>(null);

  const patch = (i: number, p: Partial<Row>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...p } : x)));

  const persist = async (d: Imported) => {
    if (d.kind === 'food') await saveFood(d.recipe); else await repo.add(d.recipe);
    onSaved?.();
  };

  const run = async () => {
    if (busy) return;
    const lines = text.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);
    if (!lines.length) return;
    if (token.trim()) tokenStore.set(token.trim());
    setBusy(true); setErr(''); setRows([]); setDraft(null); setNeedToken(false);
    try {
      // 1) 재생목록/채널은 영상 링크로 펼친다
      const urls: string[] = [];
      for (const l of lines) {
        const c = classifyUrl(l);
        if (!c) { setErr(`유튜브 링크가 아니에요: ${l}`); return; }
        if (c.type === 'video') urls.push(l);
        else urls.push(...(await post({ action: 'list', url: l, limit })).urls);
      }
      const uniq = [...new Set(urls.map((u) => extractVideoId(u) ?? u))].map((id) => urls.find((u) => (extractVideoId(u) ?? u) === id)!);
      setRows(uniq.map((url) => ({ url, state: 'wait' })));

      // 2) 이미 저장한 영상(출처 URL의 영상 ID 기준)은 건너뛴다
      const have = new Map<string, string>();
      for (const it of [...(await foodRepo.list().catch(() => [])), ...(await repo.list().catch(() => []))] as { source?: string; title?: string; bean?: string }[]) {
        const id = it.source ? extractVideoId(it.source) : null;
        if (id) have.set(id, it.title ?? it.bean ?? '');
      }
      const single = uniq.length === 1 && preview;
      for (let i = 0; i < uniq.length; i++) {
        const id = extractVideoId(uniq[i]);
        if (id && have.has(id)) { patch(i, { state: 'dup', title: have.get(id), msg: '이미 저장된 영상이에요' }); continue; }
        patch(i, { state: 'run' });
        try {
          const j = await post({ url: uniq[i], kind });
          const data = { kind: j.kind, recipe: j.recipe } as Imported;
          if (single) { patch(i, { state: 'wait', msg: '미리보기에서 확인 후 저장하세요' }); setDraft({ url: uniq[i], data }); }
          else {
            await persist(data);
            patch(i, { state: 'saved', kind: data.kind, title: data.kind === 'food' ? data.recipe.title : data.recipe.bean, brew: data.kind === 'coffee' ? data.recipe : undefined });
          }
        } catch (e) {
          if (e instanceof Error && e.message === 'AUTH') { setNeedToken(true); throw new Error('HUB_TOKEN이 필요해요. 아래에 입력 후 다시 눌러주세요'); }
          patch(i, { state: 'fail', msg: e instanceof Error ? e.message : '가져오지 못했어요' });
        }
      }
    } catch (e) { setErr(e instanceof Error ? e.message : '가져오지 못했어요'); } finally { setBusy(false); }
  };

  const savePreview = async (d: Imported) => {
    await persist(d);
    setRows((r) => r.map((x) => (x.url === draft?.url ? { ...x, state: 'saved', msg: undefined, kind: d.kind, title: d.kind === 'food' ? d.recipe.title : d.recipe.bean, brew: d.kind === 'coffee' ? d.recipe : undefined } : x)));
    setDraft(null); setText('');
  };

  const icon = { wait: '⏳', run: '🔄', saved: '✅', dup: '↩️', fail: '⚠️' } as const;
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h2>▶ 유튜브에서 레시피 가져오기</h2>
      <p className="mute">영상 링크를 붙여넣으면 자막을 읽어 상세 레시피로 정리해 저장해요. 링크를 여러 개(줄바꿈) 넣거나 재생목록·채널 링크를 넣으면 한꺼번에 가져와요. 이미 저장한 영상은 건너뜁니다. (자막이 있는 영상만)</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder={'https://www.youtube.com/watch?v=…\n(재생목록·채널 링크도 가능)'} aria-label="유튜브 링크" />
      <div className="row" style={{ marginTop: 8 }}>
        {(['auto', 'food', 'coffee'] as const).map((k) => (
          <button key={k} className={`chip${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{k === 'auto' ? '자동 판별' : k === 'food' ? '🍳 음식' : '☕ 커피'}</button>
        ))}
      </div>
      <div className="row" style={{ marginTop: 8, alignItems: 'center' }}>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', margin: 0 }}><input type="checkbox" checked={preview} onChange={(e) => setPreview(e.target.checked)} style={{ width: 'auto' }} />저장 전 미리보기 (영상 1개일 때)</label>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', margin: 0 }}>목록 최대
          <select value={limit} onChange={(e) => setLimit(Number(e.target.value))} style={{ width: 'auto' }}>{[5, 10, 20, 30].map((n) => <option key={n} value={n}>{n}개</option>)}</select>
        </label>
        <button className="btn primary" style={{ flex: '0 0 auto', marginLeft: 'auto' }} disabled={busy || !text.trim()} onClick={run}>{busy ? '분석 중… (영상당 최대 1분)' : '가져오기'}</button>
      </div>
      {needToken && <input type="password" style={{ marginTop: 8 }} value={token} onChange={(e) => setToken(e.target.value)} placeholder="HUB_TOKEN" aria-label="HUB_TOKEN" />}
      {err && <p className="hint warn">{err}</p>}
      {!!rows.length && (
        <ul className="strat" style={{ listStyle: 'none', paddingLeft: 0, marginTop: 10 }}>
          {rows.map((r, i) => (
            <li key={r.url} style={{ marginBottom: 6 }}>
              {icon[r.state]} {r.title ? <b>{r.title}</b> : <span className="mute">{r.url}</span>}
              {r.msg && <span className="mute"> — {r.msg}</span>}
              {r.state === 'saved' && <> <Link href={r.kind === 'food' ? '/food' : '/coffee'}>보기</Link>{r.brew && onStartBrew && <> · <button className="btn sm primary" onClick={() => onStartBrew(r.brew!)}>⏱ 타이머로 시작</button></>}</>}
              {r.state === 'fail' && <> <button className="btn sm" onClick={() => { setText(r.url); }}>다시 시도할 링크 채우기</button></>}
            </li>
          ))}
        </ul>
      )}
      {draft && <RecipePreview data={draft.data} onSave={savePreview} onCancel={() => { setDraft(null); setRows([]); }} />}
    </div>
  );
}
