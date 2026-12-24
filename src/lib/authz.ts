import { NextResponse } from 'next/server';
import type { Session } from 'next-auth';
import { auth } from '@/auth';
import { getDb } from '@/lib/db';
import { isRole, Role } from '@/lib/roles';

export interface AuthenticatedActor {
  session: Session;
  userId: string;
  role: Role;
  gymId: string | null;
}

export type AuthResult =
  | ({ ok: true } & AuthenticatedActor)
  | { ok: false; response: NextResponse };

/**
 * Role guard for API route handlers.
 * Re-checks the user in the database on every call, so a disabled user, soft-deleted account,
 * changed role, or updated gym assignment takes effect immediately.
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
    const gymId = (user.get('gymId') as string | null) ?? null;
    return { ok: true, session, userId, role, gymId };
  } catch (error) {
    console.error('[authz] database error (run "npm run db:setup" if tables were just upgraded):', error);
    return { ok: false, response: NextResponse.json({ error: 'Internal server error' }, { status: 500 }) };
  }
}

/** Returns the current signed-in actor (checked against the database) or null. Never rejects. */
export async function currentActor(): Promise<AuthenticatedActor | null> {
  const guard = await requireRole('admin', 'staff', 'gym');
  if (!guard.ok) return null;
  return {
    session: guard.session,
    userId: guard.userId,
    role: guard.role,
    gymId: guard.gymId,
  };
}

/** Returns the current signed-in role (checked against the database) or null. Never rejects. */
export async function currentRole(): Promise<Role | null> {
  const actor = await currentActor();
  return actor ? actor.role : null;
}
