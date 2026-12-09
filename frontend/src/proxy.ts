import { NextRequest, NextResponse } from 'next/server';
import { locales, type Locale } from './i18n/routing';

const localePattern = new RegExp(`^/(${locales.join('|')})(?:/(.*)|$)`);

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Match locale-prefixed routes, e.g. /bn, /hi/services, /ur/trading-signals
  const match = pathname.match(localePattern);
  const routePath = match ? `/${match[2] || ''}` : pathname;
  const port = request.nextUrl.port;
  const targetPort =
    port === '3001' && (routePath === '/super-admin' || routePath.startsWith('/super-admin/'))
      ? '3002'
      : port === '3002' && (routePath === '/admin' || routePath.startsWith('/admin/'))
        ? '3001'
        : undefined;

  if (targetPort) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.port = targetPort;
    return NextResponse.redirect(redirectUrl);
  }

  if (routePath === '/' && (port === '3001' || port === '3002')) {
    const loginPath = port === '3001' ? '/admin/login' : '/super-admin/login';
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = match ? `/${match[1]}${loginPath}` : loginPath;
    return NextResponse.redirect(redirectUrl);
  }

  if (match) {
    const locale = match[1] as Locale;
    const rest = match[2] ? `/${match[2]}` : '';
    // If user accesses /bn or /ur directly without a subpath, take them to the home page
    const destination = rest === '' || rest === '/' ? '/home' : rest;

    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = destination;

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-next-locale', locale);

    const response = NextResponse.rewrite(rewriteUrl, {
      request: {
        headers: requestHeaders,
      },
    });

    response.cookies.set('NEXT_LOCALE', locale, {
      path: '/',
      maxAge: 31536000,
      sameSite: 'lax',
    });

    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next|.*\\..*).*)'],
};