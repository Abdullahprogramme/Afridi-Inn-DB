import { NextRequest, NextResponse } from 'next/server';

const PUBLIC_STAFF_PATHS = ['/staff/login'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only protect /staff/** routes
  if (!pathname.startsWith('/staff')) {
    return NextResponse.next();
  }

  // Allow the login page itself
  if (PUBLIC_STAFF_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    return NextResponse.next();
  }

  // Check for session cookie
  const session = request.cookies.get('afridi_session');
  if (!session?.value) {
    const loginUrl = new URL('/staff/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/staff/:path*'],
};

