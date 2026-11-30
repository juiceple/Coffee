import Anthropic from '@anthropic-ai/sdk';

export type Extracted =
  | { kind: 'food'; data: Record<string, unknown> }
  | { kind: 'coffee'; data: Record<string, unknown> };

const MODEL = process.env.RECIPE_AI_MODEL?.trim() || 'claude-sonnet-5-5';

const TOOL = {
  name: 'submit_recipe',
  description: '영상에서 추출한 레시피를 제출한다. 영상에 레시피가 없으면 found=false.',
  input_schema: {
    type: 'object' as const,
    properties: {
      found: { type: 'boolean', description: '영상 내용에 만들 수 있는 음식/커피 레시피가 있는가' },
      kind: { type: 'string', enum: ['food', 'coffee'], description: 'food=음식·음료·디저트 요리, coffee=커피 추출(핸드드립·에어로프레스·에스프레소 등)' },
      title: { type: 'string', description: '레시피 이름 (coffee 는 원두/레시피 이름)' },
      category: { type: 'string', description: 'food 전용. 예: 한식, 간편식, 디저트, 안주' },
      servings: { type: 'string', description: 'food 전용. 예: 2인분' },
      minutes: { type: 'number', description: 'food 전용. 조리시간(분). 모르면 생략' },
      ingredients: { type: 'array', items: { type: 'string' }, description: 'food 전용. 분량 포함, 예: "양파 1/2개"' },
      steps: { type: 'array', items: { type: 'string' }, description: 'food 전용. 만드는 순서(한 단계 한 문장)' },
      roast: { type: 'string', description: 'coffee 전용. 라이트/미디엄/다크 등' },
      dripper: { type: 'string', description: 'coffee 전용. 예: V60, 칼리타, 에어로프레스' },
      filter: { type: 'string' },
      dose: { type: 'number', description: 'coffee 전용. 원두 g' },
      water: { type: 'number', description: 'coffee 전용. 총 물 g' },
      temp: { type: 'number', description: 'coffee 전용. 물 온도 ℃' },
      grind: { type: 'string', description: 'coffee 전용. 분쇄도' },
      pours: {
        type: 'array', description: 'coffee 전용. 붓기 단계. t=시작 초, g=그 단계까지의 누적 물 g',
        items: { type: 'object', properties: { label: { type: 'string' }, t: { type: 'number' }, g: { type: 'number' } }, required: ['label', 't', 'g'] },
      },
      tags: { type: 'array', items: { type: 'string' } },
      memo: { type: 'string', description: '팁·주의점·영상에서 강조한 포인트 요약' },
    },
    required: ['found'],
  },
};

const SYSTEM = `너는 유튜브 영상 자막에서 레시피를 정리하는 도우미다.
- 자막은 자동 생성이라 오탈자·띄어쓰기 오류가 많다. 문맥으로 바로잡되, 영상에 없는 재료·수치·단계를 지어내지 않는다.
- 분량이 언급되지 않은 재료는 이름만 적는다. 숫자가 불확실하면 생략한다.
- 한국어로 간결하게 쓴다. 광고·잡담·구독 요청은 제외한다.
- 반드시 submit_recipe 도구를 한 번 호출해서 결과를 제출한다. 레시피가 없으면 found=false.`;

const strArr = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);

export async function extractRecipe(transcript: string, hint: 'auto' | 'food' | 'coffee', sourceUrl: string): Promise<{ ok: true; recipe: Extracted } | { ok: false; message: string }> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return { ok: false, message: 'ANTHROPIC_API_KEY 환경변수가 설정되지 않았어요' };
  const client = new Anthropic({ apiKey });
  const hintLine = hint === 'auto' ? '음식인지 커피 추출인지는 내용을 보고 판단해라.' : `이 영상은 ${hint === 'food' ? '음식' : '커피 추출'} 레시피로 간주해라 (kind=${hint}).`;
  const res = await client.messages.create({
    model: MODEL, max_tokens: 4096, system: SYSTEM,
    tools: [TOOL], tool_choice: { type: 'auto' },
    messages: [{ role: 'user', content: `${hintLine}\n\n[영상 자막]\n${transcript}` }],
  });
  const block = res.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') return { ok: false, message: 'AI가 레시피를 정리하지 못했어요. 다시 시도해주세요.' };
  const i = block.input as Record<string, unknown>;
  if (i.found === false) return { ok: false, message: '이 영상에서 레시피를 찾지 못했어요' };
  const kind = hint !== 'auto' ? hint : i.kind === 'coffee' ? 'coffee' : 'food';
  const note = [String(i.memo ?? '').trim(), `출처: ${sourceUrl}`].filter(Boolean).join('\n');
  const tags = [...strArr(i.tags), '유튜브'];
  if (kind === 'food') {
    return { ok: true, recipe: { kind, data: { title: i.title, category: i.category, servings: i.servings, minutes: i.minutes, ingredients: strArr(i.ingredients), steps: strArr(i.steps), tags, memo: note } } };
  }
  return { ok: true, recipe: { kind, data: { bean: i.title, roast: i.roast, dripper: i.dripper, filter: i.filter, dose: i.dose, water: i.water, temp: i.temp, grind: i.grind, steps: i.pours, tags, memo: note } } };
}
