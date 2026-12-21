import type { NextAuthConfig } from 'next-auth';
import { isRole, ROLE_HOME, GYM_PORTAL_ROLES, STAFF_PORTAL_ROLES } from '@/lib/roles';

/**
 * Edge/proxy-safe auth config (no database imports).
 * Providers are added in src/auth.ts.
 */
export const authConfig = {
  trustHost: true,
  providers: [],
  session: { strategy: 'jwt', maxAge: 60 * 60 * 12 }, // 12 hours
  pages: { signIn: '/staff/login' },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string) ?? '';
        if (isRole(token.role)) session.user.role = token.role;
      }
      return session;
    },
    /** Route protection, run by proxy.ts */
    authorized({ auth, request: { nextUrl } }) {
      const path = nextUrl.pathname;
      const role = auth?.user?.role;
      const go = (to: string) => Response.redirect(new URL(to, nextUrl));

      const isStaffLogin = path === '/staff/login';
      const isGymLogin = path === '/gym/login';

      // Login pages: bounce already-signed-in users to their own dashboard
      if (isStaffLogin || isGymLogin) {
        return role ? go(ROLE_HOME[role]) : true;
      }

      if (path.startsWith('/staff')) {
        if (!role) return go('/staff/login');
        return STAFF_PORTAL_ROLES.includes(role) ? true : go(ROLE_HOME[role]);
      }

      if (path.startsWith('/gym')) {
        if (!role) return go('/gym/login');
        return GYM_PORTAL_ROLES.includes(role) ? true : go(ROLE_HOME[role]);
      }

      return true;
    },
  },
} satisfies NextAuthConfig;
