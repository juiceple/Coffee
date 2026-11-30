import { dday } from './dates';
import { choreDue, gearReplaceDue, nextDue } from './life';
import type { Bean, Chore, Expense, Gear, PantryItem } from './types';

export type Alert = { icon: string; text: string; href: string; hot: boolean };

/** 오늘 챙길 것: 유통기한 임박, 밀린 집안일, 임박 결제, 소모품 교체·보증 만료, 원두 부족. 홈 화면과 알림 전송이 공유한다. */
export function computeAlerts(d: { pantry: PantryItem[]; chores: Chore[]; expenses: Expense[]; gears: Gear[]; beans: Bean[] }): Alert[] {
  const out: Alert[] = [];
  for (const p of d.pantry) { const n = dday(p.expiry); if (n != null && n <= 3) out.push({ icon: '🧊', text: `${p.name} ${n < 0 ? '유통기한 지남' : n === 0 ? '오늘까지' : `D-${n}`}`, href: '/pantry', hot: n < 0 }); }
  for (const c of d.chores) { const n = dday(choreDue(c)); if (n != null && n <= 0) out.push({ icon: '🧹', text: `${c.name} ${n < 0 ? `${-n}일 밀림` : '오늘'}`, href: '/life', hot: n < 0 }); }
  for (const e of d.expenses) { const nd = nextDue(e), n = dday(nd ?? undefined); if (n != null && n <= 3) out.push({ icon: '💳', text: `${e.name} ${e.amount.toLocaleString('ko-KR')}원 ${n === 0 ? '오늘' : `D-${n}`}`, href: '/life', hot: n === 0 }); }
  for (const g of d.gears) {
    const w = dday(g.warranty), rd = gearReplaceDue(g), r = rd ? dday(rd) : null;
    if (r != null && r <= 7) out.push({ icon: '📦', text: `${g.name} 교체 ${r <= 0 ? '시기' : `D-${r}`}`, href: '/life', hot: r <= 0 });
    if (w != null && w >= 0 && w <= 14) out.push({ icon: '📦', text: `${g.name} 보증 D-${w}`, href: '/life', hot: false });
  }
  for (const b of d.beans) if (b.remaining > 0 && b.remaining < 40) out.push({ icon: '🫘', text: `${b.name} ${b.remaining}g 남음`, href: '/coffee', hot: false });
  return out;
}
