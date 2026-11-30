import Anthropic from '@anthropic-ai/sdk';

export type Extracted =
  | { kind: 'food'; data: Record<string, unknown> }
  | { kind: 'coffee'; data: Record<string, unknown> };

const MODEL = process.env.RECIPE_AI_MODEL?.trim() || 'claude-sonnet-5-5';

const TOOL = {
  name: 'submit_recipe',
  description: '영상에서 추출한 레시피를 최대한 자세히 제출한다. 영상에 레시피가 없으면 found=false.',
  input_schema: {
    type: 'object' as const,
    properties: {
      found: { type: 'boolean', description: '영상 내용에 만들 수 있는 음식/커피 레시피가 있는가' },
      kind: { type: 'string', enum: ['food', 'coffee'], description: 'food=음식·음료·디저트 요리, coffee=커피 추출(핸드드립·에어로프레스·에스프레소 등)' },
      title: { type: 'string', description: '레시피 이름 (coffee 는 원두/레시피 이름)' },
      summary: { type: 'string', description: '2~4문장 소개: 어떤 요리/커피인지, 맛·식감·특징, 이 레시피의 핵심 포인트' },
      category: { type: 'string', description: 'food 전용. 예: 한식, 간편식, 디저트, 안주' },
      servings: { type: 'string', description: 'food 전용. 예: 2인분' },
      minutes: { type: 'number', description: 'food 전용. 총 조리시간(분). 모르면 생략' },
      difficulty: { type: 'string', description: 'food 전용. 쉬움/보통/어려움' },
      ingredients: { type: 'array', items: { type: 'string' }, description: 'food 전용. 영상에 나온 모든 재료를 분량·손질법과 함께. 예: "양파 1/2개 (얇게 채 썰기)". 양념/소스처럼 묶음이 있으면 "[양념장]" 같은 제목 줄을 먼저 넣는다' },
      steps: { type: 'array', items: { type: 'string' }, description: 'food 전용. 빠짐없는 상세 순서. 각 단계에 불 세기·시간·상태 신호(색, 소리, 질감)·주의점을 포함. 예: "중불에서 3분, 양파가 투명해질 때까지 볶는다"' },
      stepTimes: { type: 'array', items: { type: 'number' }, description: 'food 전용. steps 와 같은 길이. 각 단계가 영상에서 시작하는 시점(초). 자막의 [m:ss] 표시를 보고 계산하고, 알 수 없으면 0' },
      storage: { type: 'string', description: 'food 전용. 보관법·재가열·유통기한 (언급된 경우만)' },
      origin: { type: 'string', description: 'coffee 전용. 원산지/농장/품종 (언급된 경우만)' },
      process: { type: 'string', description: 'coffee 전용. 가공 방식(워시드/내추럴 등)' },
      roast: { type: 'string', description: 'coffee 전용. 라이트/미디엄/다크 등' },
      dripper: { type: 'string', description: 'coffee 전용. 예: V60, 칼리타, 에어로프레스' },
      filter: { type: 'string' },
      grinder: { type: 'string', description: 'coffee 전용. 그라인더 모델과 설정값' },
      dose: { type: 'number', description: 'coffee 전용. 원두 g' },
      water: { type: 'number', description: 'coffee 전용. 총 물 g' },
      temp: { type: 'number', description: 'coffee 전용. 물 온도 ℃' },
      grind: { type: 'string', description: 'coffee 전용. 분쇄도 (굵기 설명 포함)' },
      pours: {
        type: 'array', description: 'coffee 전용. 모든 붓기 단계. t=시작 초, g=그 단계까지의 누적 물 g, label=단계 이름과 붓는 방법(예: "뜸들이기 — 중앙에 천천히 적시듯")',
        items: { type: 'object', properties: { label: { type: 'string' }, t: { type: 'number' }, g: { type: 'number' } }, required: ['label', 't', 'g'] },
      },
      tips: { type: 'array', items: { type: 'string' }, description: '영상에서 강조한 팁·실수 방지·대체 재료/대체 방법·맛 조절법. 각각 한 문장' },
      tags: { type: 'array', items: { type: 'string' } },
      memo: { type: 'string', description: '그 외 영상에서 알려준 맛 평가, 추천 조합, 변형 레시피 등 위 항목에 안 들어간 내용' },
    },
    required: ['found'],
  },
};

const SYSTEM = `너는 유튜브 영상 자막에서 레시피를 "자세하게" 정리하는 도우미다. 요약이 아니라 따라 만들 수 있는 완성도의 레시피 문서를 만든다.
- 영상에서 언급된 모든 재료·분량·온도·시간·불 세기·도구·상태 신호·팁을 빠뜨리지 말고 담는다. 단계는 뭉뚱그리지 말고 영상 흐름대로 세분한다.
- 자막은 자동 생성이라 오탈자·띄어쓰기·단위 오류가 많다. 문맥으로 바로잡되(예: "간장 일 티" → 간장 1T), 영상에 없는 재료·수치·단계를 지어내지 않는다. 분량이 안 나온 재료는 이름만 적고, 확실하지 않은 수치는 생략한다.
- 자막 앞의 [m:ss] 는 영상 시점이다. food 는 stepTimes 에 각 단계의 시작 시점(초)을 넣는다.
- 한국어로 쓴다. 광고·잡담·구독 요청은 제외한다.
- 반드시 submit_recipe 도구를 한 번 호출해서 결과를 제출한다. 레시피가 없으면 found=false.`;

const strArr = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);

type Hint = 'auto' | 'food' | 'coffee';
type Raw = { ok: true; input: Record<string, unknown> } | { ok: false; message: string };

const hintLine = (hint: Hint, title = '') => (title ? `영상 제목: ${title}\n` : '') +
  (hint === 'auto' ? '음식인지 커피 추출인지는 내용을 보고 판단해라.' : `이 영상은 ${hint === 'food' ? '음식' : '커피 추출'} 레시피로 간주해라 (kind=${hint}).`);

/** Google AI Studio(Gemini) — 무료 등급 모델. GEMINI_MODEL 이 있으면 그것만, 없으면 아래 순서로 시도(한도/모델 오류 시 다음 모델). */
const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

async function callGemini(transcript: string, hint: Hint, title: string): Promise<Raw> {
  const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!key) return { ok: false, message: 'GEMINI_API_KEY 환경변수가 설정되지 않았어요' };
  const models = process.env.GEMINI_MODEL?.trim() ? [process.env.GEMINI_MODEL.trim()] : GEMINI_MODELS;
  const shape = JSON.stringify(TOOL.input_schema.properties);
  const prompt = `${hintLine(hint, title)}\n\n아래 JSON 스키마(properties)에 맞는 JSON 객체 하나만 출력해라. 레시피가 없으면 {"found": false}.\n${shape}\n\n[영상 자막]\n${transcript}`;
  let last = '';
  for (const model of models) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2, maxOutputTokens: 8192 },
        }),
      });
      if (!res.ok) { last = `${model}: ${res.status} ${(await res.text()).slice(0, 160)}`; continue; }
      const j = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = j.candidates?.[0]?.content?.parts?.map((x) => x.text ?? '').join('') ?? '';
      const parsed = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return { ok: true, input: parsed as Record<string, unknown> };
      last = `${model}: 응답 형식 오류`;
    } catch (e) { last = `${model}: ${e instanceof Error ? e.message : '오류'}`; }
  }
  return { ok: false, message: `Gemini 호출 실패 — ${last}` };
}

async function callClaude(transcript: string, hint: Hint, title: string): Promise<Raw> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return { ok: false, message: 'ANTHROPIC_API_KEY 환경변수가 설정되지 않았어요' };
  const res = await new Anthropic({ apiKey }).messages.create({
    model: MODEL, max_tokens: 8192, system: SYSTEM, tools: [TOOL], tool_choice: { type: 'auto' },
    messages: [{ role: 'user', content: `${hintLine(hint, title)}\n\n[영상 자막]\n${transcript}` }],
  });
  const block = res.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') return { ok: false, message: 'AI가 레시피를 정리하지 못했어요. 다시 시도해주세요.' };
  return { ok: true, input: block.input as Record<string, unknown> };
}

/** RECIPE_AI_PROVIDER=gemini|claude|auto(기본). auto 는 무료인 Gemini 를 먼저 쓰고, 실패하면 Claude 키가 있을 때 Claude 로 넘어간다. */
export async function extractRecipe(transcript: string, hint: Hint, sourceUrl: string, title = ''): Promise<{ ok: true; recipe: Extracted } | { ok: false; message: string }> {
  const pref = (process.env.RECIPE_AI_PROVIDER ?? 'auto').toLowerCase();
  const hasGemini = !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY), hasClaude = !!process.env.ANTHROPIC_API_KEY;
  if (!hasGemini && !hasClaude) return { ok: false, message: 'GEMINI_API_KEY(무료) 또는 ANTHROPIC_API_KEY 환경변수를 설정해주세요' };
  const order = pref === 'claude' ? [callClaude] : pref === 'gemini' ? [callGemini] : [callGemini, callClaude].filter((f) => (f === callGemini ? hasGemini : hasClaude));
  let raw: Raw = { ok: false, message: '' };
  const errors: string[] = [];
  for (const f of order) {
    try { raw = await f(transcript, hint, title); } catch (e) { raw = { ok: false, message: e instanceof Error ? e.message : 'AI 호출 오류' }; }
    if (raw.ok) break;
    errors.push(raw.message);
  }
  if (!raw.ok) return { ok: false, message: errors.join(' / ') };
  const i = raw.input;
  if (i.found === false) return { ok: false, message: '이 영상에서 레시피를 찾지 못했어요' };
  const kind = hint !== 'auto' ? hint : i.kind === 'coffee' ? 'coffee' : 'food';
  const common = { summary: i.summary, tips: strArr(i.tips), memo: String(i.memo ?? '').trim(), source: sourceUrl };
  const tags = [...strArr(i.tags), '유튜브'];
  if (kind === 'food') {
    return { ok: true, recipe: { kind, data: { title: i.title, category: i.category, servings: i.servings, minutes: i.minutes, ingredients: strArr(i.ingredients), steps: strArr(i.steps), tags, ...common, difficulty: i.difficulty, storage: i.storage, stepTimes: i.stepTimes } } };
  }
  return { ok: true, recipe: { kind, data: { bean: i.title, roast: i.roast, dripper: i.dripper, filter: i.filter, dose: i.dose, water: i.water, temp: i.temp, grind: i.grind, steps: i.pours, tags, ...common, origin: i.origin, process: i.process, grinder: i.grinder } } };
}
