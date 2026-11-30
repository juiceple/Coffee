import { timingSafeEqual } from 'node:crypto';
import { isAuthorized } from '@/lib/server/auth';
import { errMsg } from '@/lib/server/items';
import { buildDigest, notifyConfigured, sendNotification } from '@/lib/server/notify';

export const dynamic = 'force-dynamic';

function cronOk(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const got = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  const a = Buffer.from(got), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function run(force: boolean) {
  if (!notifyConfigured()) return Response.json({ error: 'TELEGRAM_BOT_TOKEN+TELEGRAM_CHAT_ID 또는 NOTIFY_WEBHOOK_URL 환경변수를 설정해주세요' }, { status: 422 });
  try {
    const d = await buildDigest();
    if (!d && !force) return Response.json({ sent: false, reason: '오늘 챙길 것이 없어요' });
    const results = await sendNotification(d?.text ?? '🏠 오늘 챙길 것이 없어요. 알림 테스트 메시지예요.');
    return Response.json({ sent: results.some((r) => r.ok), count: d?.count ?? 0, results });
  } catch (e) { return Response.json({ error: errMsg(e) }, { status: 500 }); }
}

/** Vercel Cron(GET, Authorization: Bearer CRON_SECRET) — 매일 아침 "오늘 챙길 것"을 보낸다. 챙길 게 없으면 보내지 않는다. */
export async function GET(req: Request) {
  if (!cronOk(req) && !isAuthorized(req)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  return run(false);
}
/** 화면의 "테스트 전송" — HUB_TOKEN 인증. 챙길 게 없어도 테스트 메시지를 보낸다. */
export async function POST(req: Request) {
  if (!isAuthorized(req)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  return run(true);
}
