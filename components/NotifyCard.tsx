'use client';
import { useState } from 'react';
import { STORAGE_API, tokenStore } from '@/lib/repo';

export default function NotifyCard() {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const test = async () => {
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/notify', { method: 'POST', headers: { Authorization: `Bearer ${tokenStore.get()}` } });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? (j.sent ? `전송했어요 (${(j.results as { channel: string; ok: boolean }[]).filter((x) => x.ok).map((x) => x.channel).join(', ')})` : `전송 실패: ${JSON.stringify(j.results ?? j)}`) : j.error ?? `요청 실패 (${r.status})`);
    } catch { setMsg('요청하지 못했어요'); } finally { setBusy(false); }
  };
  return (
    <details className="card flat" style={{ marginTop: 16 }}>
      <summary>아침 알림 (텔레그램 · 웹훅)</summary>
      <div className="dbody">
        {!STORAGE_API && <p className="hint warn">알림은 서버에 저장된 데이터를 읽어 보내므로 서버 저장 모드(<code>NEXT_PUBLIC_STORAGE=api</code>)에서만 동작해요.</p>}
        <p className="mute">매일 아침 7시(한국)에 “오늘 챙길 것”(임박 재료·밀린 집안일·결제일·소모품·원두 부족)을 보내요. 챙길 게 없는 날은 보내지 않아요.</p>
        <p className="mute">환경변수: <code>TELEGRAM_BOT_TOKEN</code> + <code>TELEGRAM_CHAT_ID</code> 또는 <code>NOTIFY_WEBHOOK_URL</code>(디스코드·슬랙), 그리고 크론 인증용 <code>CRON_SECRET</code>(16자 이상).</p>
        <button className="btn" disabled={busy} onClick={test}>테스트 전송</button>
        {msg && <p className="hint">{msg}</p>}
      </div>
    </details>
  );
}
