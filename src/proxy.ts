import NextAuth from 'next-auth';
import { authConfig } from './auth.config';

// Route protection for /staff/* and /gym/* (see `authorized` in auth.config.ts)
export default NextAuth(authConfig).auth;

export const config = {
  matcher: ['/staff/:path*', '/gym/:path*'],
};
