import type { Brew } from './types';

const FRAC: Record<string, number> = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75 };
const NUM = /(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?|[½⅓⅔¼¾])/g;

export function parseQty(s: string): number {
  const t = s.trim();
  if (FRAC[t] != null) return FRAC[t];
  const mixed = t.match(/^(\d+)\s+(\d+)\/(\d+)$/); if (mixed) return +mixed[1] + +mixed[2] / +mixed[3];
  const frac = t.match(/^(\d+)\/(\d+)$/); if (frac) return +frac[1] / +frac[2];
  return Number(t);
}

/** 사람이 읽기 좋은 수량 표기: 10 이상은 정수, 그 미만은 1/4 단위 분수로 반올림. */
export function formatQty(v: number): string {
  if (!Number.isFinite(v)) return '';
  if (v >= 10) return String(Math.round(v));
  const q = Math.round(v * 4) / 4;
  if (Math.abs(v - q) > 0.06) return String(Math.round(v * 10) / 10); // 1/4 로 안 맞으면 소수 한 자리
  const whole = Math.floor(q), f = q - whole;
  const fs = f === 0.25 ? '1/4' : f === 0.5 ? '1/2' : f === 0.75 ? '3/4' : '';
  return whole && fs ? `${whole} ${fs}` : fs || String(whole);
}

/** 재료 한 줄의 수량(괄호 밖 숫자)을 factor 배로 환산한다. "[양념장]" 같은 제목 줄은 그대로 둔다. */
export function scaleLine(line: string, factor: number): string {
  if (factor === 1 || /^\s*\[.*\]\s*$/.test(line)) return line;
  return line.split(/(\([^)]*\))/).map((part) => (part.startsWith('(') ? part : part.replace(NUM, (m) => formatQty(parseQty(m) * factor)))).join('');
}

/** "2인분" → 기준 인분 수(첫 숫자). 없으면 null. */
export function baseServings(s: string): number | null {
  const m = s.match(/\d+(?:\.\d+)?/); return m ? Number(m[0]) : null;
}

/** 원두량을 바꾸면 물량과 붓기 단계의 누적 물량이 같은 비율로 변한다 (시간은 그대로). */
export function scaleBrew(b: Pick<Brew, 'dose' | 'water' | 'steps'>, dose: number) {
  const f = b.dose > 0 ? dose / b.dose : 1;
  return { dose, water: Math.round(b.water * f), steps: b.steps.map((s) => ({ ...s, g: Math.round(s.g * f) })) };
}
