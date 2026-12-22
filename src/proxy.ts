import { NextRequest, NextResponse } from 'next/server';

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const responseHeaders = new Headers();

  if (pathname === '/studio-sambat-hq' || pathname.startsWith('/studio-sambat-hq/') || pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
    responseHeaders.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  }

  const response = NextResponse.next();
  responseHeaders.forEach((value, key) => response.headers.set(key, value));
  return response;
}

export const config = {
  matcher: ['/studio-sambat-hq/:path*', '/api/admin/:path*', '/dashboard/:path*'],
};
