'use client';
import YoutubeImport from './YoutubeImport';
import { scaleBrew } from '@/lib/scale';
import { useMemo, useState } from 'react';
import Radar from './Radar';
import { Hints } from './TasteTab';
import { fmt, tuneHints } from '@/lib/brew';
import type { Brew } from '@/lib/types';
import { STORAGE_API } from '@/lib/repo';

type Props = {
  brews: Brew[]; onNew: () => void; onReuse: (b: Brew) => void; onDelete: (id: string) => Promise<void>;
  onImport: (bs: Brew[]) => Promise<number>; onRefresh: () => void;
};
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

export default function HistoryTab({ brews, onNew, onReuse, onDelete, onImport, onRefresh }: Props) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'date' | 'score'>('date');
  const [open, setOpen] = useState<string | null>(null);
  const [doses, setDoses] = useState<Record<string, string>>({}); // 기록 id → 환산할 원두량 (화면 표시용)

  const sc = (b: Brew) => { const d = Number(doses[b.id]); return scaleBrew(b, Number.isFinite(d) && d > 0 ? d : b.dose); };

  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return brews
      .filter((b) => !k || `${b.bean} ${b.memo} ${b.tags.join(' ')}`.toLowerCase().includes(k))
      .sort((a, b) => (sort === 'score' ? b.overall - a.overall : 0) || b.date.localeCompare(a.date));
  }, [brews, q, sort]);

  const exportJson = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(brews, null, 1)], { type: 'application/json' }));
    a.download = `brewlog-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  };
  const importJson = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data)) throw 0;
      alert(`${await onImport(data)}개 가져왔어요`);
    } catch { alert('올바른 백업 파일이 아니에요'); }
  };

  return (
    <>
      <YoutubeImport defaultKind="coffee" onSaved={onRefresh} onStartBrew={onReuse} />
      {brews.length > 0 && (
        <div className="row" style={{ marginBottom: 12 }}>
          <input style={{ flex: '1 1 160px' }} placeholder="원두·메모·태그 검색" aria-label="검색" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="seg" style={{ flex: '0 0 auto' }}>
            <button className={sort === 'date' ? 'on' : ''} onClick={() => setSort('date')}>최신</button>
            <button className={sort === 'score' ? 'on' : ''} onClick={() => setSort('score')}>별점</button>
          </div>
        </div>
      )}

      {!brews.length && <div className="empty card"><b>☕</b>아직 기록이 없어요.<br />첫 추출을 하고 맛을 남겨보세요.<div className="sp" /><button className="btn primary" onClick={onNew}>첫 추출 시작</button></div>}
      {!!brews.length && !list.length && <div className="empty">검색 결과가 없어요.</div>}
      {list.map((b) => (
        <div key={b.id} className="card item" onClick={() => setOpen(open === b.id ? null : b.id)}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3>{b.thumb && <img src={b.thumb} alt="" loading="lazy" style={{ width: 64, height: 36, objectFit: 'cover', borderRadius: 4, marginRight: 8, verticalAlign: 'middle' }} />}{b.bean || '이름 없는 원두'}</h3><span className="rating" aria-label={`${b.overall}점`}>{stars(b.overall)}</span>
          </div>
          <div className="mute">
            {new Date(b.date).toLocaleDateString('ko-KR')} · {b.dripper} · {b.dose}g:{b.water}g · {b.temp}°C · 분쇄 {b.grind || '-'}{b.drawdown ? ` · ${fmt(b.drawdown)}` : ''}
          </div>
          <div style={{ marginTop: 6 }}>{b.tags.map((t) => <span key={t} className="chip" style={{ cursor: 'default', minHeight: 28, padding: '2px 10px', fontSize: 13 }}>{t}</span>)}</div>
          {open === b.id && (
            <div onClick={(e) => e.stopPropagation()}>
              <div className="row" style={{ alignItems: 'flex-start', marginTop: 8 }}>
                <Radar taste={b.taste} />
                <div className="mute" style={{ flex: 1, minWidth: 180 }}>
                  {b.roast}{b.roastDate ? ` · 로스팅 ${b.roastDate}` : ''}<br />
                  필터 {b.filter || '-'}{b.tds ? <><br />TDS {b.tds}%</> : null}<br />
                  <b>붓기</b> {sc(b).steps.map((s) => `${fmt(s.t)} ${s.label} ${s.g}g`).join(' → ')}
                </div>
              </div>
              <div className="row" style={{ alignItems: 'center', marginTop: 8 }}>
                <span className="mute">원두량 환산</span>
                <input style={{ width: 80, flex: '0 0 auto' }} inputMode="decimal" aria-label="원두 g" value={doses[b.id] ?? String(b.dose)} onChange={(e) => setDoses((p) => ({ ...p, [b.id]: e.target.value }))} />
                <span className="mute">g → 물 {sc(b).water}g · 비율 1:{(sc(b).water / (sc(b).dose || 1)).toFixed(1)}</span>
              </div>
              {b.summary && <p>{b.summary}</p>}
              {(b.origin || b.process || b.grinder) && <p className="mute">{[b.origin, b.process, b.grinder && `그라인더 ${b.grinder}`].filter(Boolean).join(' · ')}</p>}
              {!!b.tips?.length && <ul className="strat">{b.tips.map((x, i) => <li key={i}>{x}</li>)}</ul>}
              {b.memo && <p>{b.memo}</p>}
              {b.source && <p className="mute">출처 <a href={b.source} target="_blank" rel="noreferrer">{b.source}</a></p>}
              <Hints list={tuneHints(b, b.taste, b.drawdown)} />
              <div className="row">
                <button className="btn sm primary" onClick={() => onReuse({ ...b, ...sc(b) })}>이 레시피로 다시</button>
                <button className="btn sm danger" onClick={() => confirm('이 기록을 삭제할까요?') && onDelete(b.id)}>삭제</button>
              </div>
            </div>
          )}
        </div>
      ))}

      <details className="card flat" style={{ marginTop: 16 }}>
        <summary>데이터 백업</summary><div className="dbody">
        <p className="mute">{STORAGE_API ? '서버(Supabase)에 저장돼요. 이전 기기 기록은 백업 파일로 가져올 수 있어요.' : '지금은 이 기기 브라우저(localStorage)에만 저장돼요. 가끔 백업하세요.'}</p>
        <div className="row">
          <button className="btn" onClick={exportJson}>백업 내보내기</button>
          <label className="btn" style={{ margin: 0 }}>가져오기
            <input type="file" accept="application/json" hidden onChange={(e) => { importJson(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </div>
      </div></details>
    </>
  );
}
