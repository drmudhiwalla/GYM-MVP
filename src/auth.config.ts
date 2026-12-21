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
    authorized({ auth, request }) {
      const { nextUrl } = request;
      const path = nextUrl.pathname;
      const role = auth?.user?.role;

      // Prefer the browser-facing Host / X-Forwarded-Host so a localhost NEXTAUTH_URL
      // or container hostname never leaks into proxy redirects in production.
      const fwdHost = request.headers.get('x-forwarded-host')?.split(',')[0].trim();
      const rawHost = fwdHost || request.headers.get('host')?.trim() || '';
      const validHost = /^[a-z0-9.-]+(:\d+)?$/i.test(rawHost) && !rawHost.startsWith('0.0.0.0');
      const proto =
        request.headers.get('x-forwarded-proto')?.split(',')[0].trim() ||
        nextUrl.protocol.replace(/:$/, '') ||
        'http';
      const origin = validHost ? `${proto}://${rawHost}` : nextUrl.origin;
      const go = (to: string) => Response.redirect(new URL(to, origin));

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
