import { NextResponse } from 'next/server';
import type { Session } from 'next-auth';
import { auth } from '@/auth';
import { getDb } from '@/lib/db';
import { isRole, Role } from '@/lib/roles';

export type AuthResult =
  | { ok: true; session: Session; userId: string; role: Role }
  | { ok: false; response: NextResponse };

/**
 * Role guard for API route handlers.
 * Re-checks the user in the database on every call, so a disabled user or a changed
 * role takes effect immediately, not when the login token expires.
 *
 *   const guard = await requireRole('admin', 'staff');
 *   if (!guard.ok) return guard.response;
 */
export async function requireRole(...allowed: Role[]): Promise<AuthResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!session || !userId) {
    return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  try {
    const { User } = await getDb();
    const user = await User.findByPk(userId);
    const role = user?.get('role');
    if (!user || !user.get('isActive') || !isRole(role)) {
      return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    }
    if (!allowed.includes(role)) {
      return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
    }
    return { ok: true, session, userId, role };
  } catch (error) {
    console.error('[authz] database error:', error);
    return { ok: false, response: NextResponse.json({ error: 'Internal server error' }, { status: 500 }) };
  }
}

/** Returns the current signed-in role (checked against the database) or null. Never rejects. */
export async function currentRole(): Promise<Role | null> {
  const guard = await requireRole('admin', 'staff', 'gym');
  return guard.ok ? guard.role : null;
}
