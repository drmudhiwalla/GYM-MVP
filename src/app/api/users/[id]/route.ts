import { NextResponse } from 'next/server';
import { getDb, recordAuditLog } from '@/lib/db';
import { ensureGymForUser } from '@/lib/db/seed';
import { requireRole } from '@/lib/authz';
import { hashPassword } from '@/lib/password';
import { isRole } from '@/lib/roles';

type Ctx = { params: Promise<{ id: string }> };

const publicUser = (u: { get: (k: string) => unknown }) => ({
  id: u.get('id'),
  gymId: u.get('gymId') ?? null,
  name: u.get('name'),
  email: u.get('email'),
  phone: u.get('phone') ?? null,
  role: u.get('role'),
  gymRole: u.get('gymRole') ?? null,
  isActive: u.get('isActive'),
  lastLoginAt: u.get('lastLoginAt'),
  createdAt: u.get('createdAt'),
});

// PATCH /api/users/[id] - update name / role / active flag / password (admin only)
export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const guard = await requireRole('admin');
    if (!guard.ok) return guard.response;

    const { id } = await params;
    const body = await request.json();
    const db = await getDb();

    const user = await db.User.findByPk(id);
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const isSelf = id === guard.userId;
    const updates: Record<string, unknown> = {};

    if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
    if (typeof body.phone === 'string') updates.phone = body.phone.trim() || null;

    if (body.role !== undefined) {
      if (!isRole(body.role)) return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
      if (isSelf && body.role !== 'admin') {
        return NextResponse.json({ error: 'You cannot change your own role' }, { status: 400 });
      }
      updates.role = body.role;
      if (body.role !== 'gym') {
        updates.gymId = null;
        updates.gymRole = null;
      }
    }

    if (body.isActive !== undefined) {
      if (isSelf && !body.isActive) {
        return NextResponse.json({ error: 'You cannot deactivate your own account' }, { status: 400 });
      }
      updates.isActive = !!body.isActive;
    }

    if (body.password !== undefined) {
      if (String(body.password).length < 8) {
        return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
      }
      updates.passwordHash = hashPassword(String(body.password));
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
    }

    await user.update(updates);
    if (user.get('role') === 'gym') {
      await ensureGymForUser(db, user);
    }

    await recordAuditLog(db, {
      gymId: (user.get('gymId') as string | null) ?? null,
      actorUserId: guard.userId,
      actorRole: guard.role,
      action: 'user.updated',
      entityType: 'user',
      entityId: id,
      metadata: { updatedFields: Object.keys(updates).filter((k) => k !== 'passwordHash') },
    });

    return NextResponse.json({ success: true, data: publicUser(user) });
  } catch (error) {
    console.error('PATCH /api/users/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/users/[id] - soft-delete an account (admin only)
export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const guard = await requireRole('admin');
    if (!guard.ok) return guard.response;

    const { id } = await params;
    if (id === guard.userId) {
      return NextResponse.json({ error: 'You cannot delete your own account' }, { status: 400 });
    }

    const db = await getDb();
    const user = await db.User.findByPk(id);
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const gymId = (user.get('gymId') as string | null) ?? null;
    await user.destroy();

    await recordAuditLog(db, {
      gymId,
      actorUserId: guard.userId,
      actorRole: guard.role,
      action: 'user.deleted',
      entityType: 'user',
      entityId: id,
      metadata: { email: user.get('email') },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/users/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
