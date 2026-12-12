// =============================================================
// Next.js Middleware — Route Protection
// =============================================================

import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

/** Same rule as lib/auth.ts: no insecure fallback in production (missing secret = nobody is authenticated). */
function getAuthSecret(): Uint8Array | null {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    return process.env.NODE_ENV === 'production' ? null : new TextEncoder().encode('dev-secret-change-in-production');
  }
  return new TextEncoder().encode(secret);
}

const SESSION_COOKIE_NAME = 'ck_session';

// Routes that require authentication
const PROTECTED_ROUTES = ['/dashboard', '/avatar', '/chat', '/voice'];

// Routes that require admin role
const ADMIN_ROUTES = ['/admin'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  let isAuthenticated = false;
  let userRole: string | undefined;

  const secret = getAuthSecret();
  if (token && secret) {
    try {
      const { payload } = await jwtVerify(token, secret);
      if (payload.userId) {
        isAuthenticated = true;
        userRole = payload.role as string | undefined;
      }
    } catch {
      // Invalid token — treat as unauthenticated
    }
  }

  // NOTE: signed-in users are redirected away from /login etc. by those pages themselves (after a server-side
  // session check). Doing it here from the JWT alone would loop when the session row has been revoked.

  // Protect dashboard routes
  if (PROTECTED_ROUTES.some((route) => pathname.startsWith(route))) {
    if (!isAuthenticated) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Protect admin routes — middleware-level check (server-side API also verifies)
  if (ADMIN_ROUTES.some((route) => pathname.startsWith(route))) {
    if (!isAuthenticated) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
    // Note: Full role check happens server-side in API routes.
    // Middleware can check JWT claims if role is embedded in token.
    // For now, the admin API routes use requireAdmin() for authoritative checks.
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/avatar/:path*',
    '/admin/:path*',
    '/chat/:path*',
    '/voice/:path*',
  ],
};
