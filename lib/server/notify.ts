import { computeAlerts } from '@/lib/alerts';
import { setToday, tzToday } from '@/lib/dates';
import { listItems } from '@/lib/server/items';
import type { Bean, Chore, Expense, Gear, PantryItem } from '@/lib/types';

/** 오늘 챙길 것 요약 문구. 챙길 게 없으면 null. */
export async function buildDigest(): Promise<{ text: string; count: number } | null> {
  const day = tzToday();
  setToday(day); // 서버(UTC)에서도 한국 날짜 기준
  const [pantry, chores, expenses, gears, beans] = await Promise.all((['pantry', 'chore', 'expense', 'gear', 'bean'] as const).map((k) => listItems(k)));
  const alerts = computeAlerts({
    pantry: pantry.map((r) => r.data as unknown as PantryItem), chores: chores.map((r) => r.data as unknown as Chore),
    expenses: expenses.map((r) => r.data as unknown as Expense), gears: gears.map((r) => r.data as unknown as Gear), beans: beans.map((r) => r.data as unknown as Bean),
  }).sort((a, b) => Number(b.hot) - Number(a.hot));
  if (!alerts.length) return null;
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  return { count: alerts.length, text: [`🏠 오늘 챙길 것 (${day.slice(5).replace('-', '/')})`, ...alerts.map((a) => `${a.hot ? '❗' : '•'} ${a.icon} ${a.text}`), ...(site ? ['', site] : [])].join('\n') };
}

export const notifyConfigured = () => !!((process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) || process.env.NOTIFY_WEBHOOK_URL);

/** 설정된 채널(텔레그램, 웹훅[디스코드·슬랙 호환])로 보낸다. 채널별 결과를 돌려준다. */
export async function sendNotification(text: string): Promise<{ channel: string; ok: boolean; error?: string }[]> {
  const out: { channel: string; ok: boolean; error?: string }[] = [];
  const tg = process.env.TELEGRAM_BOT_TOKEN?.trim(), chat = process.env.TELEGRAM_CHAT_ID?.trim();
  if (tg && chat) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${tg}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }) });
      out.push(r.ok ? { channel: 'telegram', ok: true } : { channel: 'telegram', ok: false, error: `${r.status}` }); // 응답 본문엔 토큰이 없지만 상태 코드만 노출
    } catch { out.push({ channel: 'telegram', ok: false, error: '네트워크 오류' }); }
  }
  const hook = process.env.NOTIFY_WEBHOOK_URL?.trim();
  if (hook) {
    try {
      const r = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: text, text }) });
      out.push(r.ok ? { channel: 'webhook', ok: true } : { channel: 'webhook', ok: false, error: `${r.status}` });
    } catch { out.push({ channel: 'webhook', ok: false, error: '네트워크 오류' }); }
  }
  return out;
}
