import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireRole } from '@/lib/authz';
import { hashPassword } from '@/lib/password';
import { isRole } from '@/lib/roles';

type Ctx = { params: Promise<{ id: string }> };

const publicUser = (u: { get: (k: string) => unknown }) => ({
  id: u.get('id'),
  name: u.get('name'),
  email: u.get('email'),
  role: u.get('role'),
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
    const { User } = await getDb();

    const user = await User.findByPk(id);
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const isSelf = id === guard.userId;
    const updates: Record<string, unknown> = {};

    if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();

    if (body.role !== undefined) {
      if (!isRole(body.role)) return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
      if (isSelf && body.role !== 'admin') {
        return NextResponse.json({ error: 'You cannot change your own role' }, { status: 400 });
      }
      updates.role = body.role;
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
    return NextResponse.json({ success: true, data: publicUser(user) });
  } catch (error) {
    console.error('PATCH /api/users/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/users/[id] - remove an account (admin only)
export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const guard = await requireRole('admin');
    if (!guard.ok) return guard.response;

    const { id } = await params;
    if (id === guard.userId) {
      return NextResponse.json({ error: 'You cannot delete your own account' }, { status: 400 });
    }

    const { User } = await getDb();
    const user = await User.findByPk(id);
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    await user.destroy();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/users/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
