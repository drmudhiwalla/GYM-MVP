import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { PrismaClient } from '@prisma/client';
import { verifyPassword } from '@/lib/password';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@drmudhiwalla.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin987';

const prisma = new PrismaClient();

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  providers: [
    // Hidden staff login (/staff/login)
    Credentials({
      id: 'credentials',
      name: 'Staff Login',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        if (credentials.email === ADMIN_EMAIL && credentials.password === ADMIN_PASSWORD) {
          return { id: '1', name: 'Admin', email: ADMIN_EMAIL, loginType: 'staff' };
        }
        return null;
      },
    }),
    // Public GYM login (/gym/login) - accounts stored in the Gym table
    Credentials({
      id: 'gym-credentials',
      name: 'GYM Login',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const gym = await prisma.gym.findUnique({
          where: { email: String(credentials.email).trim().toLowerCase() },
        });
        if (!gym || !verifyPassword(String(credentials.password), gym.passwordHash)) return null;
        return { id: gym.id, name: gym.name, email: gym.email, loginType: 'gym' };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // Staff = full admin; GYM = limited role (read screenings + save measurements only)
        const loginType = (user as { loginType?: string }).loginType || 'staff';
        token.loginType = loginType;
        token.role = loginType === 'gym' ? 'gym' : 'admin';
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (session.user as any).role = token.role;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (session.user as any).loginType = token.loginType;
      }
      return session;
    },
  },
  pages: {
    signIn: '/staff/login',
  },
});
