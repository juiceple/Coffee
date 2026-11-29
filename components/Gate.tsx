'use client';
import { useCallback, useEffect, useState } from 'react';
import { AUTH_EVENT, STORAGE_API, api, tokenStore } from '@/lib/repo';

/** api 저장 모드에서만 토큰(HUB_TOKEN)을 요구한다. local 모드는 그대로 통과. */
export default function Gate({ children }: { children: React.ReactNode }) {
  const [st, setSt] = useState<'checking' | 'ok' | 'need'>(STORAGE_API ? 'checking' : 'ok');
  const [val, setVal] = useState('');
  const [err, setErr] = useState('');

  const check = useCallback(async () => {
    if (!tokenStore.get()) return setSt('need');
    try { await api('/api/items?kind=food'); setSt('ok'); }
    catch (e) { if (e instanceof Error && e.message === 'unauthorized') setSt('need'); else { setErr('서버에 연결하지 못했어요'); setSt('need'); } }
  }, []);

  useEffect(() => {
    if (!STORAGE_API) return;
    check();
    const on = () => setSt('need');
    window.addEventListener(AUTH_EVENT, on);
    return () => window.removeEventListener(AUTH_EVENT, on);
  }, [check]);

  if (st === 'ok') return <>{children}</>;
  if (st === 'checking') return <main><div className="empty">불러오는 중…</div></main>;
  return (
    <main>
      <form className="card" style={{ marginTop: 48 }} onSubmit={(e) => { e.preventDefault(); setErr(''); tokenStore.set(val.trim()); setSt('checking'); check().then(() => !tokenStore.get() && setErr('토큰이 맞지 않아요')); }}>
        <h2>🔒 자취방 허브</h2>
        <label htmlFor="tok">접속 토큰 (HUB_TOKEN)</label>
        <input id="tok" type="password" autoComplete="current-password" value={val} onChange={(e) => setVal(e.target.value)} />
        {err && <p className="hint warn">{err}</p>}
        <div className="sp" /><button className="btn primary" style={{ width: '100%' }} disabled={!val.trim()}>들어가기</button>
      </form>
    </main>
  );
}
