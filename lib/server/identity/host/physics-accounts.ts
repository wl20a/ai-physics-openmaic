import 'server-only';

import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getServerPersistenceProvider } from '@/lib/persistence/server-provider';
import type { OwnerAuthMethod } from '@/lib/server/identity';

const derive = promisify(scrypt);
const cookieName = 'ai_physics_session';
const lifetime = 30 * 24 * 60 * 60;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export function physicsAccountsEnabled() {
  return process.env.AI_PHYSICS_ACCOUNTS === '1';
}

async function poolForAccounts() {
  return (await getServerPersistenceProvider(process.env.DATABASE_URL ?? '')).pool;
}

export async function isPhysicsFirstSetup() {
  if (process.env.AI_PHYSICS_DESKTOP_LEGACY_OWNER !== '1') return false;
  const pool = await poolForAccounts();
  return (await pool.query('SELECT 1 FROM ai_physics_accounts LIMIT 1')).rowCount === 0;
}

export async function ensurePhysicsAccounts() {
  const pool = await poolForAccounts();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ai_physics_accounts (
      owner_id text PRIMARY KEY,
      username text UNIQUE NOT NULL,
      password_hash text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ai_physics_sessions (
      token_hash text PRIMARY KEY,
      owner_id text NOT NULL REFERENCES ai_physics_accounts(owner_id) ON DELETE CASCADE,
      expires_at timestamptz NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ai_physics_session_expiration
      ON ai_physics_sessions (expires_at);
  `);
}

async function newSession(
  db: Pick<Awaited<ReturnType<typeof poolForAccounts>>, 'query'>,
  ownerId: string,
) {
  const token = randomBytes(32).toString('hex');
  await db.query('DELETE FROM ai_physics_sessions WHERE expires_at <= now()');
  await db.query(
    "INSERT INTO ai_physics_sessions VALUES ($1, $2, now() + $3 * interval '1 second')",
    [digest(token), ownerId, lifetime],
  );
  return token;
}

export async function registerPhysicsAccount(username: string, password: string) {
  const salt = randomBytes(16).toString('hex');
  const key = (await derive(password, salt, 64)) as Buffer;
  const pool = await poolForAccounts();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize first-run setup so exactly one account inherits the local library.
    await client.query('SELECT pg_advisory_xact_lock(764158271)');
    const first = (await client.query('SELECT 1 FROM ai_physics_accounts LIMIT 1')).rowCount === 0;
    const ownerId =
      first && process.env.AI_PHYSICS_DESKTOP_LEGACY_OWNER === '1'
        ? 'local'
        : `physics-${randomUUID()}`;
    const inserted = await client.query(
      'INSERT INTO ai_physics_accounts VALUES ($1, $2, $3) ON CONFLICT (username) DO NOTHING',
      [ownerId, username, `${salt}:${key.toString('hex')}`],
    );
    const token = inserted.rowCount ? await newSession(client, ownerId) : null;
    await client.query('COMMIT');
    return token;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function loginPhysicsAccount(username: string, password: string) {
  const pool = await poolForAccounts();
  const {
    rows: [account],
  } = await pool.query<{ owner_id: string; password_hash: string }>(
    'SELECT owner_id, password_hash FROM ai_physics_accounts WHERE username = $1',
    [username],
  );
  const [salt, hash] = account?.password_hash.split(':') ?? ['0'.repeat(32), '0'.repeat(128)];
  const actual = (await derive(password, salt, 64)) as Buffer;
  const matches = timingSafeEqual(actual, Buffer.from(hash, 'hex'));
  return account && matches ? newSession(pool, account.owner_id) : null;
}

function validToken(token: string | undefined): token is string {
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
}

async function readAccount(token: string | undefined) {
  if (!validToken(token)) return null;
  const pool = await poolForAccounts();
  const {
    rows: [account],
  } = await pool.query<{ owner_id: string; username: string }>(
    `SELECT a.owner_id, a.username FROM ai_physics_sessions s
     JOIN ai_physics_accounts a USING (owner_id)
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [digest(token)],
  );
  return account ?? null;
}

export const physicsAccount = cache(async () => {
  if (!physicsAccountsEnabled()) return null;
  return readAccount((await cookies()).get(cookieName)?.value);
});

export async function requirePhysicsAccount() {
  if (physicsAccountsEnabled() && !(await physicsAccount())) redirect('/login');
}

export const physicsAccountAuth: OwnerAuthMethod = {
  name: 'ai-physics-account',
  async authenticate(request) {
    const token = request.headers
      .get('cookie')
      ?.split(';')
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith(`${cookieName}=`))
      ?.slice(cookieName.length + 1);
    if (token === undefined) return { status: 'not-applicable' };
    const account = await readAccount(token);
    if (!account) return { status: 'invalid' };
    return {
      status: 'authenticated',
      principal: {
        ownerId: account.owner_id,
        kind: 'user',
        assurance: 'verified',
        channel: 'web',
        roles: new Set(),
      },
    };
  },
};

export async function setPhysicsSession(token: string, secure: boolean) {
  (await cookies()).set(cookieName, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure,
    maxAge: lifetime,
  });
}

export async function logoutPhysicsAccount() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (validToken(token)) {
    const pool = await poolForAccounts();
    await pool.query('DELETE FROM ai_physics_sessions WHERE token_hash = $1', [digest(token)]);
  }
  jar.delete(cookieName);
}
