'use client';
import { useEffect, useRef, useState } from 'react';
import { scaleLine } from '@/lib/scale';
import { mmss, timeLink } from '@/lib/youtube-id';
import type { FoodRecipe } from '@/lib/types';

/** 단계 문장에서 "3분", "30초", "1시간 20분" 같은 시간을 초로 뽑는다 (여러 개면 첫 번째). */
export function stepSeconds(text: string): number | null {
  const m = text.match(/(?:(\d+)\s*시간)?\s*(?:(\d+)\s*분)?\s*(?:(\d+)\s*초)?/g)?.find((x) => /\d/.test(x));
  if (!m) return null;
  const t = m.match(/(?:(\d+)\s*시간)?\s*(?:(\d+)\s*분)?\s*(?:(\d+)\s*초)?/);
  const s = (Number(t?.[1] ?? 0) * 3600) + (Number(t?.[2] ?? 0) * 60) + Number(t?.[3] ?? 0);
  return s > 0 && s <= 4 * 3600 ? s : null;
}

function beep() {
  try {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new C(); const o = ctx.createOscillator(); o.frequency.value = 880; o.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.6);
    navigator.vibrate?.([300, 150, 300]);
  } catch {}
}

/** 큰 글씨로 한 단계씩 보여주는 조리 화면. 화면 꺼짐 방지 + 단계 속 시간으로 타이머. */
export default function CookMode({ recipe, factor, onClose }: { recipe: FoodRecipe; factor: number; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [showIng, setShowIng] = useState(false);
  const [left, setLeft] = useState<number | null>(null); // 남은 초
  const [ringing, setRinging] = useState(false);
  const lock = useRef<{ release(): Promise<void> } | null>(null);
  const steps = recipe.steps;

  useEffect(() => { // 요리 중 화면이 꺼지지 않게 (지원하는 브라우저만)
    const nav = navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } };
    const get = () => nav.wakeLock?.request('screen').then((l) => { lock.current = l; }).catch(() => {});
    get();
    const vis = () => { if (document.visibilityState === 'visible') get(); };
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); lock.current?.release().catch(() => {}); };
  }, []);

  useEffect(() => {
    if (left == null) return;
    if (left <= 0) { setRinging(true); beep(); return; }
    const t = setTimeout(() => setLeft((x) => (x == null ? x : x - 1)), 1000);
    return () => clearTimeout(t);
  }, [left]);
  useEffect(() => { setLeft(null); setRinging(false); }, [i]);

  const secs = stepSeconds(steps[i] ?? '');
  const at = recipe.stepTimes?.[i];
  return (
    <div role="dialog" aria-label="조리 모드" style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'var(--bg)', display: 'flex', flexDirection: 'column', padding: 16, overflowY: 'auto' }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <b>👩‍🍳 {recipe.title}</b><button className="btn sm" onClick={onClose}>종료</button>
      </div>
      <div style={{ height: 6, background: 'var(--line)', borderRadius: 3, margin: '10px 0' }}><div style={{ width: `${steps.length ? ((i + 1) / steps.length) * 100 : 0}%`, height: '100%', background: 'var(--accent)', borderRadius: 3 }} /></div>
      <div className="mute">{steps.length ? `${i + 1} / ${steps.length} 단계` : '순서가 없는 레시피예요'}</div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16, padding: '12px 0' }}>
        <p style={{ fontSize: 26, lineHeight: 1.5, margin: 0 }}>{steps[i] ?? ''}</p>
        {secs != null && (
          <div>
            {left == null ? <button className="btn primary" style={{ fontSize: 18 }} onClick={() => setLeft(secs)}>⏱ {mmss(secs)} 타이머 시작</button>
              : <div className="row" style={{ alignItems: 'center' }}>
                  <b style={{ fontSize: 40, color: ringing ? '#d9534f' : undefined }}>{mmss(Math.max(0, left))}</b>
                  {ringing ? <button className="btn" onClick={() => { setLeft(null); setRinging(false); }}>알림 끄기</button> : <button className="btn" onClick={() => setLeft(null)}>취소</button>}
                </div>}
          </div>
        )}
        {recipe.source && at ? <a className="mute" href={timeLink(recipe.source, at)} target="_blank" rel="noreferrer">▶ 영상 {mmss(at)} 부분 보기</a> : null}
      </div>
      {showIng && <div className="card flat"><ul className="strat">{recipe.ingredients.map((x, k) => <li key={k}>{scaleLine(x, factor)}</li>)}</ul></div>}
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn" style={{ flex: '0 0 auto' }} onClick={() => setShowIng((v) => !v)}>{showIng ? '재료 닫기' : '재료'}</button>
        <button className="btn" style={{ flex: 1, fontSize: 18 }} disabled={i === 0} onClick={() => setI(i - 1)}>← 이전</button>
        {i < steps.length - 1 ? <button className="btn primary" style={{ flex: 2, fontSize: 18 }} onClick={() => setI(i + 1)}>다음 →</button> : <button className="btn primary" style={{ flex: 2, fontSize: 18 }} onClick={onClose}>완성! 🎉</button>}
      </div>
    </div>
  );
}
