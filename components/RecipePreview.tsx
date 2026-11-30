'use client';
import { useState } from 'react';
import type { Brew, FoodRecipe } from '@/lib/types';

export type Imported = { kind: 'food'; recipe: FoodRecipe } | { kind: 'coffee'; recipe: Brew };

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const num = (s: string, d: number) => { const n = Number(s); return Number.isFinite(n) && s.trim() !== '' ? n : d; };

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <div style={{ marginTop: 10 }}><label>{label}</label>{children}</div>;

/** AI가 정리한 레시피를 저장 전에 확인·수정하는 폼. */
export default function RecipePreview({ data, onSave, onCancel }: { data: Imported; onSave: (d: Imported) => Promise<void>; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async (d: Imported) => { setBusy(true); setErr(''); try { await onSave(d); } catch { setErr('저장하지 못했어요'); } finally { setBusy(false); } };
  return (
    <div style={{ marginTop: 14, borderTop: '1px solid var(--line, #8884)', paddingTop: 10 }}>
      <h3>미리보기 · 수정 ({data.kind === 'food' ? '🍳 음식' : '☕ 커피'})</h3>
      {data.recipe.thumb && <img src={data.recipe.thumb} alt="" style={{ width: '100%', maxWidth: 320, borderRadius: 8 }} />}
      {data.kind === 'food' ? <Food r={data.recipe} busy={busy} onSave={(r) => go({ kind: 'food', recipe: r })} onCancel={onCancel} />
        : <Coffee r={data.recipe} busy={busy} onSave={(r) => go({ kind: 'coffee', recipe: r })} onCancel={onCancel} />}
      {err && <p className="hint warn">{err}</p>}
    </div>
  );
}

function Food({ r, busy, onSave, onCancel }: { r: FoodRecipe; busy: boolean; onSave: (r: FoodRecipe) => void; onCancel: () => void }) {
  const [f, setF] = useState({ title: r.title, summary: r.summary ?? '', category: r.category, servings: r.servings, minutes: r.minutes == null ? '' : String(r.minutes), difficulty: r.difficulty ?? '', ingredients: r.ingredients.join('\n'), steps: r.steps.join('\n'), tips: (r.tips ?? []).join('\n'), storage: r.storage ?? '', tags: r.tags.join(', '), memo: r.memo });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = () => {
    const steps = lines(f.steps);
    onSave({
      ...r, title: f.title.trim() || r.title, summary: f.summary.trim() || undefined, category: f.category.trim(), servings: f.servings.trim(),
      minutes: f.minutes.trim() ? num(f.minutes, 0) || null : null, difficulty: f.difficulty.trim() || undefined,
      ingredients: lines(f.ingredients), steps, tips: lines(f.tips), storage: f.storage.trim() || undefined,
      tags: f.tags.split(/[,\n]/).map((t) => t.trim()).filter(Boolean), memo: f.memo.trim(),
      // 단계 수가 바뀌면 영상 시점이 어긋나므로 버린다
      stepTimes: r.stepTimes && r.stepTimes.length === steps.length ? r.stepTimes : undefined,
    });
  };
  return (
    <>
      <Field label="이름"><input value={f.title} onChange={set('title')} /></Field>
      <Field label="소개"><textarea value={f.summary} onChange={set('summary')} rows={2} /></Field>
      <div className="grid" style={{ marginTop: 10 }}>
        <div><label>분류</label><input value={f.category} onChange={set('category')} /></div>
        <div><label>인분</label><input value={f.servings} onChange={set('servings')} /></div>
        <div><label>조리시간(분)</label><input inputMode="numeric" value={f.minutes} onChange={set('minutes')} /></div>
        <div><label>난이도</label><input value={f.difficulty} onChange={set('difficulty')} /></div>
      </div>
      <Field label="재료 (한 줄에 하나)"><textarea value={f.ingredients} onChange={set('ingredients')} rows={8} /></Field>
      <Field label="만드는 순서 (한 줄에 한 단계)"><textarea value={f.steps} onChange={set('steps')} rows={10} /></Field>
      <Field label="팁 (한 줄에 하나)"><textarea value={f.tips} onChange={set('tips')} rows={4} /></Field>
      <Field label="보관법"><input value={f.storage} onChange={set('storage')} /></Field>
      <Field label="태그 (쉼표로 구분)"><input value={f.tags} onChange={set('tags')} /></Field>
      <Field label="메모"><textarea value={f.memo} onChange={set('memo')} rows={3} /></Field>
      <div className="row" style={{ marginTop: 12 }}><button className="btn primary" disabled={busy} onClick={save}>저장</button><button className="btn" onClick={onCancel}>버리기</button></div>
    </>
  );
}

function Coffee({ r, busy, onSave, onCancel }: { r: Brew; busy: boolean; onSave: (r: Brew) => void; onCancel: () => void }) {
  const [f, setF] = useState({ bean: r.bean, summary: r.summary ?? '', origin: r.origin ?? '', process: r.process ?? '', roast: r.roast, dripper: r.dripper, filter: r.filter, grinder: r.grinder ?? '', grind: r.grind, dose: String(r.dose), water: String(r.water), temp: String(r.temp), steps: r.steps.map((s) => `${s.t}|${s.g}|${s.label}`).join('\n'), tips: (r.tips ?? []).join('\n'), tags: r.tags.join(', '), memo: r.memo });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = () => onSave({
    ...r, bean: f.bean.trim() || r.bean, summary: f.summary.trim() || undefined, origin: f.origin.trim() || undefined, process: f.process.trim() || undefined,
    roast: f.roast.trim(), dripper: f.dripper.trim(), filter: f.filter.trim(), grinder: f.grinder.trim() || undefined, grind: f.grind.trim(),
    dose: num(f.dose, r.dose), water: num(f.water, r.water), temp: num(f.temp, r.temp),
    steps: lines(f.steps).map((l) => { const [t, g, ...rest] = l.split('|'); return { t: num(t, 0), g: num(g, 0), label: rest.join('|').trim() }; }),
    tips: lines(f.tips), tags: f.tags.split(/[,\n]/).map((t) => t.trim()).filter(Boolean), memo: f.memo.trim(),
  });
  return (
    <>
      <Field label="원두 / 레시피 이름"><input value={f.bean} onChange={set('bean')} /></Field>
      <Field label="소개"><textarea value={f.summary} onChange={set('summary')} rows={2} /></Field>
      <div className="grid" style={{ marginTop: 10 }}>
        <div><label>원산지</label><input value={f.origin} onChange={set('origin')} /></div>
        <div><label>가공</label><input value={f.process} onChange={set('process')} /></div>
        <div><label>로스팅</label><input value={f.roast} onChange={set('roast')} /></div>
        <div><label>드리퍼</label><input value={f.dripper} onChange={set('dripper')} /></div>
        <div><label>필터</label><input value={f.filter} onChange={set('filter')} /></div>
        <div><label>그라인더</label><input value={f.grinder} onChange={set('grinder')} /></div>
        <div><label>분쇄도</label><input value={f.grind} onChange={set('grind')} /></div>
        <div><label>원두(g)</label><input inputMode="decimal" value={f.dose} onChange={set('dose')} /></div>
        <div><label>물(g)</label><input inputMode="decimal" value={f.water} onChange={set('water')} /></div>
        <div><label>온도(℃)</label><input inputMode="decimal" value={f.temp} onChange={set('temp')} /></div>
      </div>
      <Field label="붓기 단계 (한 줄에 하나: 시작초|누적 물g|설명)"><textarea value={f.steps} onChange={set('steps')} rows={6} /></Field>
      <Field label="팁 (한 줄에 하나)"><textarea value={f.tips} onChange={set('tips')} rows={3} /></Field>
      <Field label="태그 (쉼표로 구분)"><input value={f.tags} onChange={set('tags')} /></Field>
      <Field label="메모"><textarea value={f.memo} onChange={set('memo')} rows={3} /></Field>
      <div className="row" style={{ marginTop: 12 }}><button className="btn primary" disabled={busy} onClick={save}>저장</button><button className="btn" onClick={onCancel}>버리기</button></div>
    </>
  );
}
