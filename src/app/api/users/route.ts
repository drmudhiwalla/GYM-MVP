import { NextResponse } from 'next/server';
import { UniqueConstraintError } from 'sequelize';
import { getDb } from '@/lib/db';
import { requireRole } from '@/lib/authz';
import { hashPassword } from '@/lib/password';
import { isRole } from '@/lib/roles';

const publicUser = (u: { get: (k: string) => unknown }) => ({
  id: u.get('id'),
  name: u.get('name'),
  email: u.get('email'),
  role: u.get('role'),
  isActive: u.get('isActive'),
  lastLoginAt: u.get('lastLoginAt'),
  createdAt: u.get('createdAt'),
});

// GET /api/users - list accounts (admin only)
export async function GET() {
  try {
    const guard = await requireRole('admin');
    if (!guard.ok) return guard.response;

    const { User } = await getDb();
    const users = await User.findAll({ order: [['createdAt', 'DESC']] });
    return NextResponse.json({ success: true, data: users.map(publicUser) });
  } catch (error) {
    console.error('GET /api/users error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/users - create an account (admin only)
export async function POST(request: Request) {
  try {
    const guard = await requireRole('admin');
    if (!guard.ok) return guard.response;

    const { name, email, password, role } = await request.json();

    if (!name || !email || !password || !role) {
      return NextResponse.json({ error: 'name, email, password and role are required' }, { status: 400 });
    }
    if (!isRole(role)) {
      return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
    }
    if (String(password).length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
    }

    const { User } = await getDb();
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      passwordHash: hashPassword(String(password)),
      role,
      isActive: true,
    });

    return NextResponse.json({ success: true, data: publicUser(user) }, { status: 201 });
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 });
    }
    console.error('POST /api/users error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
