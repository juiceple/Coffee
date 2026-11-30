import { isAuthorized } from '@/lib/server/auth';
import { deleteItem, errMsg, getItem, listItems, upsertItems, type Row } from '@/lib/server/items';
import { importVideo } from '@/lib/server/import';
import { extractVideoId } from '@/lib/youtube-id';
import { suggestMeals } from '@/lib/meals';
import { dday, setToday, tzToday } from '@/lib/dates';
import type { FoodRecipe, PantryItem } from '@/lib/types';
import { normalizeBrew, normalizeFood, normalizeGeneric, titleOf } from '@/lib/server/normalize';

export const dynamic = 'force-dynamic';
export const maxDuration = 120; // import_youtube_recipe 가 자막+AI 호출로 오래 걸릴 수 있음

/**
 * 최소 MCP 서버 (Streamable HTTP, stateless, JSON 응답).
 * 지원: initialize / ping / tools/list / tools/call. 인증: Authorization: Bearer HUB_TOKEN (또는 ?key=HUB_TOKEN).
 */
type Json = Record<string, unknown>;
const KIND_ENUM = { type: 'string', enum: ['food', 'coffee'], description: 'food=음식 레시피, coffee=커피 추출 레시피' };

const TOOLS = [
  {
    name: 'search_recipes',
    description: '저장된 레시피를 검색/목록 조회한다. 제목·재료·원두·태그·메모에서 query를 찾는다. query 없으면 최신순 목록.',
    inputSchema: { type: 'object', properties: { kind: KIND_ENUM, query: { type: 'string' }, limit: { type: 'number', description: '기본 20, 최대 100' } } },
  },
  {
    name: 'get_recipe',
    description: 'id로 레시피 한 개의 전체 내용을 가져온다.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
  },
  {
    name: 'save_food_recipe',
    description: '음식 레시피를 저장한다. id를 주면 해당 레시피를 덮어쓴다(수정). 수정 전에는 get_recipe로 기존 내용을 먼저 확인할 것.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '수정할 때만' }, title: { type: 'string' }, category: { type: 'string', description: '예: 한식, 간편식, 안주' },
        servings: { type: 'string', description: '예: 1인분' }, minutes: { type: 'number', description: '조리시간(분)' },
        ingredients: { type: 'array', items: { type: 'string' }, description: '예: "양파 1/2개"' },
        steps: { type: 'array', items: { type: 'string' } }, tags: { type: 'array', items: { type: 'string' } }, memo: { type: 'string' },
      },
      required: ['title', 'ingredients', 'steps'],
    },
  },
  {
    name: 'save_coffee_recipe',
    description: '커피 추출 레시피(기록)를 저장한다. 시음 점수는 선택. id를 주면 덮어쓴다.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' }, bean: { type: 'string', description: '원두 이름' }, roast: { type: 'string', description: '라이트/미디엄/다크 등' },
        dripper: { type: 'string', description: '예: V60' }, filter: { type: 'string' }, dose: { type: 'number', description: '원두 g' },
        water: { type: 'number', description: '물 g' }, temp: { type: 'number', description: '물 온도 ℃' }, grind: { type: 'string', description: '분쇄도, 예: ZP6 5.0' },
        steps: { type: 'array', description: '붓기 단계. t=시작 초, g=누적 물 g', items: { type: 'object', properties: { label: { type: 'string' }, t: { type: 'number' }, g: { type: 'number' } }, required: ['label', 't', 'g'] } },
        overall: { type: 'number', description: '별점 0~5' }, tags: { type: 'array', items: { type: 'string' } }, memo: { type: 'string' },
      },
      required: ['bean', 'dose', 'water'],
    },
  },
  {
    name: 'import_youtube_recipe',
    description: '유튜브 영상 링크에서 자막을 읽어 음식/커피 레시피를 자세히 정리해 바로 저장한다. 이미 같은 영상으로 저장된 레시피가 있으면 새로 만들지 않고 그걸 알려준다. 자막이 있는 영상만 가능.',
    inputSchema: { type: 'object', properties: { url: { type: 'string', description: '유튜브 영상 링크' }, kind: { type: 'string', enum: ['auto', 'food', 'coffee'], description: '기본 auto(내용 보고 판별)' } }, required: ['url'] },
  },
  {
    name: 'list_pantry',
    description: '냉장고 재고 목록. 유통기한 임박한 순으로 정렬해서 돌려준다.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'save_pantry_item',
    description: '냉장고에 재료를 추가/수정한다. id를 주면 덮어쓴다. 같은 이름이 이미 있으면 새로 만들지 말고 id로 수정할 것.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, qty: { type: 'string', description: '예: 2개, 300g' }, expiry: { type: 'string', description: 'YYYY-MM-DD' }, location: { type: 'string', description: '냉장/냉동/실온' }, note: { type: 'string' } }, required: ['name'] },
  },
  {
    name: 'remove_pantry_item',
    description: '냉장고 재료를 삭제한다(다 먹음/버림).',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
  },
  {
    name: 'suggest_meals',
    description: '냉장고 재고로 만들 수 있는 저장된 음식 레시피를 추천한다. 부족한 재료가 적은 순, 유통기한 임박 재료를 쓰는 순. 기본 양념(소금·간장 등)은 있다고 간주한다.',
    inputSchema: { type: 'object', properties: { limit: { type: 'number', description: '기본 8' } } },
  },
  {
    name: 'log_cooked',
    description: '레시피를 해먹었다고 요리 기록을 남긴다.',
    inputSchema: { type: 'object', properties: { recipe_id: { type: 'string' }, rating: { type: 'number', description: '1~5' }, memo: { type: 'string' } }, required: ['recipe_id'] },
  },
  {
    name: 'delete_recipe',
    description: 'id로 레시피를 삭제한다. 되돌릴 수 없으니 사용자가 명확히 요청했을 때만 호출한다.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
  },
];

const label = (k: string) => (k === 'food' ? 'food' : 'coffee');
const summary = (r: Row) => {
  const d = r.data as Json;
  return r.kind === 'food'
    ? { id: r.id, kind: 'food', title: r.title, category: d.category, minutes: d.minutes, tags: d.tags }
    : { id: r.id, kind: 'coffee', title: r.title, roast: d.roast, dripper: d.dripper, ratio: `${d.dose}g:${d.water}g`, overall: d.overall, tags: d.tags, date: d.date };
};
const text = (v: unknown, isError = false) => ({ content: [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v, null, 1) }], isError });

async function callTool(name: string, a: Json) {
  switch (name) {
    case 'search_recipes': {
      const kind = a.kind === 'food' ? 'food' : a.kind === 'coffee' ? 'brew' : undefined;
      const q = String(a.query ?? '').trim().toLowerCase();
      const limit = Math.min(100, Math.max(1, Number(a.limit) || 20));
      const rows = (await listItems(kind)).filter((r) => (r.kind === 'brew' || r.kind === 'food') && (!q || `${r.title} ${JSON.stringify(r.data)}`.toLowerCase().includes(q)));
      return text({ total: rows.length, results: rows.slice(0, limit).map(summary) });
    }
    case 'get_recipe': {
      const r = await getItem(String(a.id ?? ''));
      return r ? text({ id: r.id, kind: label(r.kind), ...r.data }) : text('해당 id의 레시피가 없어요.', true);
    }
    case 'save_food_recipe': {
      const prev = a.id ? await getItem(String(a.id)) : null;
      if (prev && prev.kind !== 'food') return text('이 id는 음식 레시피가 아니에요.', true);
      const d = normalizeFood({ ...(prev?.data ?? {}), ...a });
      await upsertItems('food', [{ id: d.id, title: titleOf('food', d), data: d }]);
      return text({ saved: true, id: d.id, title: d.title });
    }
    case 'save_coffee_recipe': {
      const prev = a.id ? await getItem(String(a.id)) : null;
      if (prev && prev.kind !== 'brew') return text('이 id는 커피 레시피가 아니에요.', true);
      const d = normalizeBrew({ ...(prev?.data ?? {}), ...a });
      await upsertItems('brew', [{ id: d.id, title: titleOf('brew', d), data: d }]);
      return text({ saved: true, id: d.id, title: titleOf('brew', d) });
    }
    case 'import_youtube_recipe': {
      const url = String(a.url ?? '').trim(), vid = extractVideoId(url);
      if (!vid) return text('유튜브 영상 링크 형식이 아니에요.', true);
      const dup = (await listItems()).find((r) => extractVideoId(String((r.data as Json).source ?? '')) === vid);
      if (dup) return text({ saved: false, duplicate: true, id: dup.id, kind: label(dup.kind), title: dup.title, note: '이미 저장된 영상이에요' });
      const r = await importVideo(url, a.kind === 'food' || a.kind === 'coffee' ? a.kind : 'auto');
      if (!r.ok) return text(r.message, true);
      const kind = r.kind === 'food' ? 'food' : 'brew';
      await upsertItems(kind, [{ id: r.recipe.id, title: titleOf(kind, r.recipe), data: r.recipe }]);
      return text({ saved: true, id: r.recipe.id, kind: r.kind, title: titleOf(kind, r.recipe) });
    }
    case 'list_pantry': {
      const rows = (await listItems('pantry')).map((r) => ({ id: r.id, ...(r.data as Json) } as Json));
      rows.sort((x, y) => (dday(String(x.expiry)) ?? 9999) - (dday(String(y.expiry)) ?? 9999));
      return text({ total: rows.length, items: rows.map((r) => ({ ...r, dday: dday(String(r.expiry)) })) });
    }
    case 'save_pantry_item': {
      const prev = a.id ? await getItem(String(a.id)) : null;
      if (a.id && (!prev || prev.kind !== 'pantry')) return text('이 id는 냉장고 재료가 아니에요.', true);
      const g = normalizeGeneric('pantry', { addedAt: tzToday(), ...(prev?.data ?? {}), ...a });
      await upsertItems('pantry', [{ id: g.id, title: g.title, data: g.data }]);
      return text({ saved: true, id: g.id, name: g.title });
    }
    case 'remove_pantry_item': {
      const r = await getItem(String(a.id ?? ''));
      if (!r || r.kind !== 'pantry') return text('해당 id의 냉장고 재료가 없어요.', true);
      await deleteItem(r.id);
      return text({ removed: true, id: r.id });
    }
    case 'suggest_meals': {
      const pantry = (await listItems('pantry')).map((r) => r.data as unknown as PantryItem);
      const recipes = (await listItems('food')).map((r) => r.data as unknown as FoodRecipe);
      const out = suggestMeals(recipes, pantry).slice(0, Math.min(20, Math.max(1, Number(a.limit) || 8)));
      return text({ count: out.length, suggestions: out.map((s) => ({ id: s.recipe.id, title: s.recipe.title, have: s.have, missing: s.missing, expiring_soon: s.expiring })) });
    }
    case 'log_cooked': {
      const r = await getItem(String(a.recipe_id ?? ''));
      if (!r || r.kind !== 'food') return text('해당 id의 음식 레시피가 없어요.', true);
      const g = normalizeGeneric('cooklog', { date: tzToday(), recipeId: r.id, title: r.title, rating: Math.min(5, Math.max(1, Number(a.rating) || 4)), memo: a.memo });
      await upsertItems('cooklog', [{ id: g.id, title: r.title, data: g.data }]);
      return text({ logged: true, id: g.id, title: r.title });
    }
    case 'delete_recipe': {
      const id = String(a.id ?? '');
      if (!(await getItem(id))) return text('해당 id의 레시피가 없어요.', true);
      await deleteItem(id);
      return text({ deleted: true, id });
    }
    default: return null;
  }
}

async function handle(msg: Json): Promise<Json | null> {
  const id = msg.id as string | number | undefined;
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id, result });
  const err = (code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });
  if (id === undefined) return null; // notification (예: notifications/initialized)
  switch (msg.method) {
    case 'initialize': {
      const want = (msg.params as Json | undefined)?.protocolVersion;
      return ok({
        protocolVersion: typeof want === 'string' ? want : '2025-03-26',
        capabilities: { tools: {} }, serverInfo: { name: 'jachwi-hub', version: '1.0.0' },
        instructions: '자취방 허브의 커피/음식 레시피 저장소. 저장 전 search_recipes로 중복을 확인하고, 수정은 get_recipe → save_*_recipe(id 포함) 순서로 한다.',
      });
    }
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: TOOLS });
    case 'tools/call': {
      const p = (msg.params ?? {}) as Json;
      try {
        const r = await callTool(String(p.name), (p.arguments ?? {}) as Json);
        return r ? ok(r) : err(-32602, `unknown tool: ${p.name}`);
      } catch (e) { return ok(text(`오류: ${errMsg(e)}`, true)); }
    }
    default: return err(-32601, `method not found: ${msg.method}`);
  }
}

export async function POST(req: Request) {
  setToday(tzToday()); // 서버는 UTC 라 한국 날짜 기준으로 D-day 계산
  if (!isAuthorized(req, true)) return Response.json({ error: 'unauthorized' }, { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } });
  let body: unknown;
  try { body = await req.json(); } catch { return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } }, { status: 400 }); }
  const batch = Array.isArray(body);
  const msgs = (Array.isArray(body) ? body : [body]) as Json[];
  const out = (await Promise.all(msgs.map((m) => handle(m)))).filter(Boolean);
  if (!out.length) return new Response(null, { status: 202 });
  return Response.json(batch ? out : out[0]);
}

// stateless 서버라 SSE 스트림/세션 종료는 지원하지 않음
export async function GET() { return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } }); }
export async function DELETE() { return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } }); }
