import { defineMiddleware } from 'astro:middleware';

function isKeystaticRoute(pathname: string): boolean {
  return (
    pathname === '/keystatic' ||
    pathname.startsWith('/keystatic/') ||
    pathname === '/api/keystatic' ||
    pathname.startsWith('/api/keystatic/')
  );
}

export const onRequest = defineMiddleware(async (context, next) => {
  if (!isKeystaticRoute(context.url.pathname)) {
    return next();
  }

  const response = await next();
  const headers = new Headers(response.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
