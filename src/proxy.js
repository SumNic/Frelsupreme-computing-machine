// src/proxy.js
import { NextResponse } from 'next/server';

const supportedLocales = ['en', 'ru'];
const defaultLocale = 'ru';

export function proxy(request) {
  const cookieLocale = request.cookies.get('NEXT_LOCALE')?.value;
  const locale = supportedLocales.includes(cookieLocale) ? cookieLocale : defaultLocale;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-next-intl-locale', locale);

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: ['/((?!api|_next|_static|favicon.ico).*)'],
};

