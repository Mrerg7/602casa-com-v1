export const CANONICAL_HOST = '602casa.com';

function directoryPath(pathname: string): string {
  if (pathname === '/index.html' || pathname.endsWith('/index.html')) {
    const next = pathname.slice(0, -'index.html'.length);
    return next === '' ? '/' : next;
  }
  return pathname;
}

/** Canonical URL if this request should redirect; otherwise null. */
export function canonicalLocation(url: URL): string | null {
  const pathname = directoryPath(url.pathname);
  const needsRedirect =
    url.hostname !== CANONICAL_HOST || url.protocol !== 'https:' || url.pathname !== pathname;

  if (!needsRedirect) return null;

  return new URL(pathname + url.search, `https://${CANONICAL_HOST}`).toString();
}

/** 301 to the canonical URL. Do not send noindex — Google may honor noindex and skip the redirect. */
export function canonicalRedirectResponse(location: string): Response {
  return new Response(null, {
    status: 301,
    headers: {
      Location: location,
    },
  });
}
