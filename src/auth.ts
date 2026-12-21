import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { getDb } from '@/lib/db';
import { verifyPassword } from '@/lib/password';
import { GYM_PORTAL_ROLES, isRole, Role, STAFF_PORTAL_ROLES } from '@/lib/roles';
import { authConfig } from './auth.config';

/** Looks the user up in MySQL and checks password, active flag and that the role may use this portal. */
async function authenticate(
  credentials: Partial<Record<'email' | 'password', unknown>>,
  allowedRoles: readonly Role[]
) {
  if (!credentials?.email || !credentials?.password) return null;

  try {
    const { User } = await getDb();
    const user = await User.findOne({
      where: { email: String(credentials.email).trim().toLowerCase() },
    });
    if (!user) return null;

    const role = user.get('role');
    if (!user.get('isActive') || !isRole(role) || !allowedRoles.includes(role)) return null;
    if (!verifyPassword(String(credentials.password), user.get('passwordHash') as string)) return null;

    await user.update({ lastLoginAt: new Date() });
    return {
      id: user.get('id') as string,
      name: user.get('name') as string,
      email: user.get('email') as string,
      role,
    };
  } catch (error) {
    console.error('[auth] database error:', error);
    return null;
  }
}

const credentialFields = {
  email: { label: 'Email', type: 'email' },
  password: { label: 'Password', type: 'password' },
} as const;

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    // Staff portal (/staff/login): admin + staff roles
    Credentials({
      id: 'credentials',
      name: 'Staff Login',
      credentials: credentialFields,
      authorize: (credentials) => authenticate(credentials, STAFF_PORTAL_ROLES),
    }),
    // GYM portal (/gym/login): gym role
    Credentials({
      id: 'gym-credentials',
      name: 'GYM Login',
      credentials: credentialFields,
      authorize: (credentials) => authenticate(credentials, GYM_PORTAL_ROLES),
    }),
  ],
});
