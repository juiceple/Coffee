import { addDays, iso, nextMonthly, today } from './dates';
import type { Chore, Expense, Gear } from './types';

/** 고정지출의 다음 결제일 */
export function nextDue(e: Expense): string | null {
  if (e.cycle === 'monthly') return e.day >= 1 && e.day <= 31 ? nextMonthly(e.day) : null;
  if (!e.date) return null;
  if (e.cycle === 'once') return e.date >= today() ? e.date : null;
  const [, m, d] = e.date.split('-').map(Number), y = new Date().getFullYear();
  for (const yy of [y, y + 1]) { const c = iso(new Date(yy, m - 1, Math.min(d, new Date(yy, m, 0).getDate()))); if (c >= today()) return c; }
  return null;
}
export const choreDue = (c: Chore) => (c.lastDone ? addDays(c.lastDone, c.everyDays || 1) : today());
export const gearReplaceDue = (g: Gear) => (g.replaceEveryDays > 0 ? addDays(g.lastReplaced || g.purchased || today(), g.replaceEveryDays) : null);

