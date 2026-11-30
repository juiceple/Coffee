import Anthropic from '@anthropic-ai/sdk';

export type ReceiptItem = { name: string; qty: string; shelfLifeDays: number; location: string };

const SYSTEM = `너는 마트 영수증/장 본 사진에서 "식재료와 먹거리"만 뽑아 냉장고 재고 목록으로 정리하는 도우미다.
- 봉투, 배달비, 할인, 포인트, 세제 등 먹거리가 아닌 것은 제외한다.
- name 은 브랜드·용량 코드를 빼고 일반적인 재료명으로 쓴다 (예: "CJ 햇반 210G*12" → "햇반", "국산 대파 1단" → "대파").
- qty 는 사 온 수량을 짧게 (예: "12개", "1단", "500g"). 모르면 "1개".
- shelfLifeDays 는 지금 사서 보관했을 때 대략 먹을 수 있는 일수(정수 추정): 잎채소·두부 3~7, 고기·생선 2~3(냉동이면 90), 계란 21, 우유 7~10, 양파·감자 30, 라면·통조림 180 등.
- location 은 냉장/냉동/실온 중 하나.
- 사진에서 읽을 수 없으면 지어내지 말고 빈 목록을 낸다.
- submit_items 도구를 한 번 호출해 결과를 제출한다.`;

const ITEM = { type: 'object', properties: { name: { type: 'string' }, qty: { type: 'string' }, shelfLifeDays: { type: 'number' }, location: { type: 'string', enum: ['냉장', '냉동', '실온'] } }, required: ['name', 'qty', 'shelfLifeDays', 'location'] };

const clean = (v: unknown): ReceiptItem[] =>
  (Array.isArray(v) ? v : []).slice(0, 80).map((x) => x as Record<string, unknown>).map((x) => ({
    name: String(x.name ?? '').trim().slice(0, 60), qty: String(x.qty ?? '').trim().slice(0, 30),
    shelfLifeDays: Math.min(730, Math.max(1, Math.round(Number(x.shelfLifeDays) || 7))), location: ['냉장', '냉동', '실온'].includes(String(x.location)) ? String(x.location) : '냉장',
  })).filter((x) => x.name);

async function viaGemini(b64: string, mime: string): Promise<ReceiptItem[]> {
  const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  const models = process.env.GEMINI_MODEL?.trim() ? [process.env.GEMINI_MODEL.trim()] : ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
  let last = '';
  for (const model of models) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [{ role: 'user', parts: [{ inlineData: { mimeType: mime, data: b64 } }, { text: '이 사진의 식재료를 {"items":[{"name","qty","shelfLifeDays","location"}]} 형태의 JSON 으로만 출력해라.' }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.1, maxOutputTokens: 4096 },
        }),
      });
      if (!r.ok) { last = `${model}: ${r.status}`; continue; }
      const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const t = j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
      return clean((JSON.parse(t.replace(/^```(?:json)?\s*|\s*```$/g, '')) as { items?: unknown }).items);
    } catch (e) { last = `${model}: ${e instanceof Error ? e.message : '오류'}`; }
  }
  throw new Error(`Gemini 호출 실패 — ${last}`);
}

async function viaClaude(b64: string, mime: string): Promise<ReceiptItem[]> {
  const res = await new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY!.trim() }).messages.create({
    model: process.env.RECIPE_AI_MODEL?.trim() || 'claude-sonnet-5-5', max_tokens: 4096, system: SYSTEM,
    tools: [{ name: 'submit_items', description: '정리한 식재료 목록을 제출한다', input_schema: { type: 'object', properties: { items: { type: 'array', items: ITEM } }, required: ['items'] } }], tool_choice: { type: 'auto' },
    messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: mime as 'image/jpeg', data: b64 } }, { type: 'text', text: '이 사진의 식재료를 정리해 submit_items 로 제출해줘.' }] }],
  });
  const block = res.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') throw new Error('AI가 목록을 정리하지 못했어요');
  return clean((block.input as { items?: unknown }).items);
}

/** RECIPE_AI_PROVIDER=gemini|claude|auto — 레시피 추출과 같은 규칙(무료 Gemini 우선, 실패 시 Claude). */
export async function readReceipt(b64: string, mime: string): Promise<ReceiptItem[]> {
  const pref = (process.env.RECIPE_AI_PROVIDER ?? 'auto').toLowerCase();
  const hasG = !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY), hasC = !!process.env.ANTHROPIC_API_KEY;
  if (!hasG && !hasC) throw new Error('GEMINI_API_KEY(무료) 또는 ANTHROPIC_API_KEY 환경변수를 설정해주세요');
  const order = pref === 'claude' ? [viaClaude] : pref === 'gemini' ? [viaGemini] : [...(hasG ? [viaGemini] : []), ...(hasC ? [viaClaude] : [])];
  const errs: string[] = [];
  for (const f of order) { try { return await f(b64, mime); } catch (e) { errs.push(e instanceof Error ? e.message : '오류'); } }
  throw new Error(errs.join(' / '));
}
