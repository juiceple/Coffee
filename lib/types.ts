export type Step = { label: string; t: number; g: number };
export const AXES = [
  ['acid', '산미'], ['sweet', '단맛'], ['bitter', '쓴맛'],
  ['body', '바디'], ['aroma', '향'], ['finish', '후미'],
] as const;
export type AxisKey = (typeof AXES)[number][0];
export type Taste = Record<AxisKey, number>;
export const DEFAULT_TASTE: Taste = { acid: 3, sweet: 3, bitter: 3, body: 3, aroma: 3, finish: 3 };
export const TAGS = ['시트러스','베리','과일','꽃향','캐러멜','초콜릿','견과','달콤','깔끔','묵직','밍밍','떫음','탄맛','발효','허브'];

export type Recipe = {
  bean: string; roast: string; roastDate: string; dripper: string; filter: string;
  dose: number; water: number; temp: number; grind: string; steps: Step[];
};
export type Brew = Recipe & {
  id: string; date: string; drawdown: number | null; tds: number | null;
  taste: Taste; overall: number; tags: string[]; memo: string;
  /** 유튜브 가져오기 등으로 채워지는 상세 정보 (모두 선택) */
  summary?: string; origin?: string; process?: string; grinder?: string; tips?: string[]; source?: string;
  sourceTitle?: string; channel?: string; thumb?: string;
};

/** 음식 레시피 (허브의 '음식' 탭 + AI가 저장/조회) */
export type FoodRecipe = {
  id: string; title: string; category: string; servings: string; minutes: number | null;
  ingredients: string[]; steps: string[]; tags: string[]; memo: string; createdAt: string;
  /** 상세 정보 (모두 선택) */
  summary?: string; difficulty?: string; tips?: string[]; storage?: string; source?: string;
  sourceTitle?: string; channel?: string; thumb?: string;
  /** steps[i] 가 영상의 몇 초에서 시작하는지 (0 = 모름) */
  stepTimes?: number[];
};
export type ItemKind = 'brew' | 'food' | 'pantry' | 'bean' | 'plan' | 'cooklog' | 'expense' | 'chore' | 'gear';

/** 냉장고 재고 */
export type PantryItem = { id: string; name: string; qty: string; expiry: string; location: string; note: string; addedAt: string };
/** 원두 재고 */
export type Bean = { id: string; name: string; roaster: string; roastDate: string; boughtDate: string; grams: number; remaining: number; price: number; note: string };
/** 식단 한 칸 (날짜 + 끼니 + 레시피) */
export type PlanEntry = { id: string; date: string; slot: string; recipeId: string; recipeTitle: string; note: string };
/** 요리 기록 */
export type CookLog = { id: string; date: string; recipeId: string; title: string; rating: number; memo: string; planId?: string };
/** 고정지출/구독. cycle: monthly(매월 day일) | yearly(매년 date) | once */
export type Expense = { id: string; name: string; amount: number; cycle: string; day: number; date: string; category: string; note: string };
/** 집안일: 마지막으로 한 날 + 주기(일) */
export type Chore = { id: string; name: string; everyDays: number; lastDone: string; note: string };
/** 물건·소모품: 구매일, 보증 만료, 소모품 교체 주기 */
export type Gear = { id: string; name: string; purchased: string; warranty: string; replaceEveryDays: number; lastReplaced: string; location: string; note: string };
