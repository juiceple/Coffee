import { timingSafeEqual } from 'node:crypto';

/** HUB_TOKEN 하나로 사이트(UI)와 AI(MCP)를 모두 보호한다. 헤더 Authorization: Bearer <토큰>, MCP는 ?key= 도 허용. */
export function isAuthorized(req: Request, allowQueryKey = false): boolean {
  const secret = process.env.HUB_TOKEN;
  if (!secret || secret.length < 16) return false; // 토큰이 없거나 너무 짧으면 전부 거부
  const h = req.headers.get('authorization') ?? '';
  const got = h.startsWith('Bearer ') ? h.slice(7) : (allowQueryKey ? new URL(req.url).searchParams.get('key') ?? '' : '');
  const a = Buffer.from(got), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
