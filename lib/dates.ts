/** 날짜는 모두 'YYYY-MM-DD' (로컬 시간대) 문자열로 다룬다. */
export const iso = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const today = () => iso();
const at = (s: string) => new Date(`${s}T00:00:00`);
export const addDays = (s: string, n: number) => { const d = at(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a: string, b: string) => Math.round((at(b).getTime() - at(a).getTime()) / 86400000);
/** 오늘 기준 며칠 남았나 (지났으면 음수). 날짜가 비었으면 null. */
export const dday = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? daysBetween(today(), s) : null);
export const weekStart = (s: string) => { const d = at(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); }; // 월요일
export const DOW = ['일', '월', '화', '수', '목', '금', '토'];
export const label = (s: string) => `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}(${DOW[at(s).getDay()]})`;
export const ddayText = (n: number | null) => (n == null ? '' : n === 0 ? 'D-day' : n > 0 ? `D-${n}` : `D+${-n}`);
/** 매월 day일 결제의 다음 결제일 (오늘 포함). 31일이 없는 달은 말일. */
export function nextMonthly(day: number, from = today()): string {
  const d = at(from);
  for (let k = 0; k < 2; k++) {
    const y = d.getFullYear(), m = d.getMonth() + k;
    const last = new Date(y, m + 1, 0).getDate();
    const c = iso(new Date(y, m, Math.min(day, last)));
    if (c >= from) return c;
  }
  return from;
}
