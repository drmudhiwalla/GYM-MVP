import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { PrismaClient } from '@prisma/client';
import { hashPassword, verifyPassword } from '@/lib/password';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@drmudhiwalla.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin987';

const prisma = new PrismaClient();

// Seed GYM accounts. Set GYM_SEED_EMAIL + GYM_SEED_PASSWORD in production to use your
// own account instead of the demo ones.
function seedGymAccounts() {
  const email = process.env.GYM_SEED_EMAIL;
  const password = process.env.GYM_SEED_PASSWORD;
  if (email && password) {
    return [{ name: process.env.GYM_SEED_NAME || 'Gym', email, password }];
  }
  return [
    { name: 'Demo Gym', email: 'gym@demo.com', password: 'Gym@12345' },
    { name: 'FitZone Gym', email: 'fitzone@demo.com', password: 'Fitzone@12345' },
  ];
}

// The deployed database may not have been seeded; create the GYM accounts on first use.
async function ensureGymAccounts() {
  if ((await prisma.gym.count()) === 0) {
    for (const g of seedGymAccounts()) {
      await prisma.gym.create({
        data: { name: g.name, email: g.email.trim().toLowerCase(), passwordHash: hashPassword(g.password) },
      });
    }
  }
}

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
        try {
          await ensureGymAccounts();
          const gym = await prisma.gym.findUnique({
            where: { email: String(credentials.email).trim().toLowerCase() },
          });
          if (!gym || !verifyPassword(String(credentials.password), gym.passwordHash)) return null;
          return { id: gym.id, name: gym.name, email: gym.email, loginType: 'gym' };
        } catch (error) {
          // Most likely the `gyms` table is missing: run `npx prisma db push` on the server
          console.error('[gym-login] database error:', error);
          return null;
        }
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
