-- 자취방 허브 통합 저장소: 커피 기록(brew) + 음식 레시피(food).
-- 서버(Next.js API / MCP)가 service role 키로만 접근합니다. RLS는 켜고 정책은 두지 않아 anon 키로는 접근 불가.
create table if not exists public.hub_items (
  id text primary key,
  kind text not null check (kind in ('brew', 'food')),
  title text not null default '',
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hub_items_kind_created on public.hub_items (kind, created_at desc);
alter table public.hub_items enable row level security;
