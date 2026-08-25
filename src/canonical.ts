export const CANONICAL_HOST = '602casa.com';

/** Collapse /index.html → / when building an off-host redirect target (one hop). */
export function directoryPath(pathname: string): string {
  if (pathname === '/index.html' || pathname.endsWith('/index.html')) {
    const next = pathname.slice(0, -'index.html'.length);
    return next === '' ? '/' : next;
  }
  return pathname;
}

/**
 * Canonical URL if this request should redirect; otherwise null.
 * Only host/protocol mismatches redirect. Same-host path aliases
 * (/index.html) stay 200 + rel=canonical so Search Console does not
 * classify them as "Page with redirect".
 */
export function canonicalLocation(url: URL): string | null {
  if (url.hostname === CANONICAL_HOST && url.protocol === 'https:') {
    return null;
  }

  const pathname = directoryPath(url.pathname);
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

/** Paths that must never be indexed as soft-200 documents. */
export function isNotFoundDocumentPath(pathname: string): boolean {
  return pathname === '/404' || pathname === '/404/' || pathname === '/404.html';
}
