'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { STORAGE_API, foodRepo, repo } from '@/lib/repo';
import YoutubeImport from './YoutubeImport';
import BackupCard from './BackupCard';
import NotifyCard from './NotifyCard';
import { computeAlerts } from '@/lib/alerts';
import { useCollection } from '@/lib/useCollection';
import type { Bean, Chore, Expense, Gear, PantryItem } from '@/lib/types';

const ICON = {
  coffee: 'M5 9h11v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V9Z M16 10h1.5a2.5 2.5 0 0 1 0 5H16 M8 3v2 M12 3v2',
  food: 'M4 4v6a2 2 0 0 0 2 2v8 M8 4v6a2 2 0 0 1-2 2 M17 4c-2 1.5-3 4-3 7h3v9',
  fridge: 'M6 3h12v18H6Z M6 10h12 M9 6v1.5 M9 13v3',
  plan: 'M4 6h16v14H4Z M4 10h16 M8 3v4 M16 3v4',
  life: 'M4 11 12 4l8 7 M6 10v10h12V10 M10 20v-5h4v5',
};
const Orb = ({ d, c, size = 'm' }: { d: string; c: string; size?: 's' | 'm' }) => (
  <span className={`orb ${size}`} style={{ ['--c' as string]: c } as React.CSSProperties} aria-hidden><svg viewBox="0 0 24 24"><path d={d} /></svg></span>
);

const SECTIONS = [
  { href: '/coffee', icon: ICON.coffee, color: '#8a4b24', name: '커피', desc: '추출 타이머 · 레시피 · 시음 기록', key: 'brew' },
  { href: '/food', icon: ICON.food, color: '#c2570c', name: '음식 레시피', desc: '해먹은 요리 저장 · 검색', key: 'food' },
  { href: '/pantry', icon: ICON.fridge, color: '#0071e3', name: '냉장고', desc: '재고 · 유통기한 · 오늘 뭐 해먹지', key: 'pantry' },
  { href: '/plan', icon: ICON.plan, color: '#6b46c1', name: '식단', desc: '주간 식단 · 장보기', key: 'plan' },
  { href: '/life', icon: ICON.life, color: '#248a3d', name: '생활', desc: '고정지출 · 집안일 · 소모품', key: 'life', wide: true },
] as const;

const today = () => new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });

export default function Hub() {
  const [n, setN] = useState<Record<string, number>>({});
  const [origin, setOrigin] = useState('');
  const count = () => {
    repo.list().then((l) => setN((p) => ({ ...p, brew: l.length }))).catch(() => {});
    foodRepo.list().then((l) => setN((p) => ({ ...p, food: l.length }))).catch(() => {});
  };
  useEffect(() => {
    setOrigin(location.origin);
    repo.list().then((l) => setN((p) => ({ ...p, brew: l.length }))).catch(() => {});
    foodRepo.list().then((l) => setN((p) => ({ ...p, food: l.length }))).catch(() => {});
  }, []);
  const pantry = useCollection<PantryItem>('pantry').items, plan = useCollection('plan').items, beans = useCollection<Bean>('bean').items;
  const chores = useCollection<Chore>('chore').items, expenses = useCollection<Expense>('expense').items, gears = useCollection<Gear>('gear').items;
  const counts: Record<string, number> = { ...n, pantry: pantry.length, plan: plan.length, life: chores.length + expenses.length + gears.length };
  const alerts = computeAlerts({ pantry, chores, expenses, gears, beans }); // 오늘 챙길 것
  const mcp = `${origin || 'https://내-사이트'}/mcp`;

  return (
    <>
      <main>
        <header className="hub-head">
          <div><span className="date" suppressHydrationWarning>{today()}</span><h1>자취방</h1></div>
          <span className="pill"><i />{STORAGE_API ? 'AI 연동 켜짐' : '이 기기에만 저장 중'}</span>
        </header>
        {!!alerts.length && (
          <section className="card" aria-label="오늘 챙길 것">
            <h2 style={{ fontSize: 13, color: 'var(--mute)', marginBottom: 6 }}>오늘 챙길 것</h2>
            {alerts.map((a, i) => (
              <Link key={i} href={a.href} className="alert-row" style={{ color: a.hot ? 'var(--bad)' : 'inherit' }}>
                <span aria-hidden style={{ fontSize: 20 }}>{a.icon}</span><span className="t">{a.text}</span>
                <svg width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".5" aria-hidden><path d="M1 1l6 6-6 6" /></svg>
              </Link>
            ))}
          </section>
        )}
        <nav className="hub-grid" aria-label="기능">
          {SECTIONS.map((s) => (
            <Link key={s.href} href={s.href} className={`card hub-card${'wide' in s && s.wide ? ' wide' : ''}`}>
              <div className="top-r"><Orb d={s.icon} c={s.color} /><span className="n">{counts[s.key] ?? '–'}</span></div>
              <div><b>{s.name}</b><span className="mute">{s.desc}</span></div>
            </Link>
          ))}
        </nav>

        <YoutubeImport onSaved={count} />

        <NotifyCard />
        <BackupCard onDone={count} />

        <details className="card flat" style={{ marginTop: 16 }}>
          <summary>AI 연결하기 (MCP)</summary>
          <div className="dbody">
            {!STORAGE_API && <p className="hint warn">지금은 localStorage 모드라 AI가 읽을 수 없어요. README의 “AI 연동 켜기”를 먼저 진행하세요.</p>}
            <p className="mute">AI에게 “이 레시피 저장해줘”, “내 카레 레시피 불러줘”라고 말하면 아래 서버를 통해 저장·조회해요.</p>
            <label>MCP 주소</label><input readOnly value={mcp} onFocus={(e) => e.currentTarget.select()} />
            <p className="mute" style={{ marginTop: 8 }}>인증: <code>Authorization: Bearer &lt;HUB_TOKEN&gt;</code> 헤더 (헤더를 못 넣는 클라이언트는 주소 뒤에 <code>?key=토큰</code>).</p>
            <pre className="code">{`claude mcp add --transport http jachwi ${mcp} \\\n  --header "Authorization: Bearer <HUB_TOKEN>"`}</pre>
            <p className="mute">제공 도구: search_recipes · get_recipe · save_food_recipe · save_coffee_recipe · import_youtube_recipe · list_pantry · save_pantry_item · remove_pantry_item · suggest_meals · log_cooked · delete_recipe</p>
          </div>
        </details>
      </main>
    </>
  );
}
