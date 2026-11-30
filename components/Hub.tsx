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

const SECTIONS = [
  { href: '/coffee', icon: '☕', name: '커피', desc: '추출 타이머 · 레시피 · 시음 기록', key: 'brew' },
  { href: '/food', icon: '🍳', name: '음식 레시피', desc: '해먹은 요리 저장 · 검색', key: 'food' },
  { href: '/pantry', icon: '🧊', name: '냉장고', desc: '재고 · 유통기한 · 오늘 뭐 해먹지', key: 'pantry' },
  { href: '/plan', icon: '📅', name: '식단', desc: '주간 식단 · 장보기', key: 'plan' },
  { href: '/life', icon: '🏠', name: '생활', desc: '고정지출 · 집안일 · 소모품', key: 'life' },
] as const;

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
      <div className="top"><div className="top-in"><h1>🏠 자취방 허브</h1><small>{STORAGE_API ? 'AI 연동 켜짐' : '이 기기에만 저장 중'}</small></div></div>
      <main>
        {!!alerts.length && (
          <div className="card" style={{ marginBottom: 12 }}>
            <h2>오늘 챙길 것</h2>
            {alerts.map((a, i) => <div key={i} style={{ padding: '3px 0' }}><Link href={a.href} style={{ color: a.hot ? '#d9534f' : 'inherit', textDecoration: 'none' }}>{a.icon} {a.text}</Link></div>)}
          </div>
        )}
        <div className="hub-grid">
          {SECTIONS.map((s) => (
            <Link key={s.href} href={s.href} className="card hub-card">
              <span className="hub-ic" aria-hidden>{s.icon}</span>
              <b>{s.name}</b><span className="mute">{s.desc}</span>
              <span className="chip" style={{ cursor: 'inherit', minHeight: 28, padding: '2px 10px', fontSize: 13 }}>{counts[s.key] ?? '–'}개</span>
            </Link>
          ))}
        </div>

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
