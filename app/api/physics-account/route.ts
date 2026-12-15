import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  loginPhysicsAccount,
  logoutPhysicsAccount,
  physicsAccountsEnabled,
  registerPhysicsAccount,
  setPhysicsSession,
} from '@/lib/server/identity/host/physics-accounts';

export const runtime = 'nodejs';

const credentials = z.object({
  action: z.enum(['login', 'register']),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,24}$/),
  password: z.string().min(8).max(128),
});
const windowMs = 5 * 60_000;
let windowUntil = 0;
let attempts = 0;
const byUser = new Map<string, number>();

function rateLimited(username: string) {
  if (Date.now() >= windowUntil) {
    windowUntil = Date.now() + windowMs;
    attempts = 0;
    byUser.clear();
  }
  const userAttempts = byUser.get(username) ?? 0;
  if (attempts >= 40 || userAttempts >= 8) return true;
  attempts++;
  byUser.set(username, userAttempts + 1);
  return false;
}

function error(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  if (!physicsAccountsEnabled()) return new Response(null, { status: 404 });
  const originHeader = request.headers.get('origin');
  const fetchSite = request.headers.get('sec-fetch-site');
  let origin: URL;
  try {
    origin = new URL(originHeader ?? '');
  } catch {
    return error('请从 AI Physics 界面提交。', 403);
  }
  // Next may canonicalize its internal URL to localhost even if the browser uses 127.0.0.1.
  if (
    origin.origin !== originHeader ||
    origin.host !== request.headers.get('host') ||
    !['http:', 'https:'].includes(origin.protocol) ||
    (fetchSite && fetchSite !== 'same-origin')
  ) {
    return error('请从 AI Physics 界面提交。', 403);
  }
  if (
    process.env.AI_PHYSICS_DESKTOP_LEGACY_OWNER === '1' &&
    !['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname)
  ) {
    return error('请在本机打开 AI Physics。', 403);
  }
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return error('请求格式有误。', 415);
  }
  const raw = await request.text();
  if (raw.length > 2048) return error('请求内容过长。', 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return error('请求格式有误。', 400);
  }

  if (body && typeof body === 'object' && 'action' in body && body.action === 'logout') {
    await logoutPhysicsAccount();
    return Response.json({ ok: true });
  }
  const parsed = credentials.safeParse(body);
  if (!parsed.success)
    return error('用户名需要 3–24 位英文字母、数字或下划线，密码需要 8–128 个字符。', 400);
  const { action, username, password } = parsed.data;
  if (rateLimited(username)) return error('尝试次数过多，请稍后再试。', 429);
  const token =
    action === 'login'
      ? await loginPhysicsAccount(username, password)
      : await registerPhysicsAccount(username, password);
  if (!token)
    return action === 'login'
      ? error('用户名或密码不正确。', 401)
      : error('这个用户名已被使用。', 409);
  await setPhysicsSession(token, origin.protocol === 'https:');
  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
