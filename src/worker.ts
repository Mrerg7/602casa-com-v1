import {
  canonicalLocation,
  canonicalRedirectResponse,
  isNotFoundDocumentPath,
} from './canonical';

interface Env {
  ASSETS: { fetch(request: Request | URL): Promise<Response> };
}

const HSTS = 'max-age=31536000; includeSubDomains; preload';

/** Long-cache immutable build assets + images. HTML stays fresh for SEO. */
function cacheControlFor(pathname: string, contentType: string | null): string | null {
  if (pathname.startsWith('/_astro/') || pathname.startsWith('/_image/')) {
    return 'public, max-age=31536000, immutable';
  }
  if (/\.(svg|png|jpg|jpeg|webp|avif|ico|woff2?)$/i.test(pathname)) {
    return 'public, max-age=86400, stale-while-revalidate=604800';
  }
  if (contentType?.includes('text/html')) {
    return 'public, max-age=0, must-revalidate';
  }
  if (pathname === '/sitemap-index.xml' || pathname.endsWith('.xml') || pathname === '/robots.txt') {
    return 'public, max-age=3600';
  }
  return null;
}

async function fetchAsset(env: Env, request: Request, url: URL): Promise<Response> {
  // With html_handling=none, "/" does not auto-map to index.html — fetch it explicitly.
  if (url.pathname === '/' || url.pathname === '') {
    return env.ASSETS.fetch(new URL('/index.html', url.origin));
  }
  // Serve /es/ from its directory index for hreflang parity.
  if (url.pathname === '/es/' || url.pathname === '/es') {
    return env.ASSETS.fetch(new URL('/es/index.html', url.origin));
  }
  return env.ASSETS.fetch(request);
}

function withSecurityHeaders(response: Response, opts?: { noindex?: boolean; pathname?: string }): Response {
  const headers = new Headers(response.headers);
  headers.set('Strict-Transport-Security', HSTS);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Minimal CSP that keeps the single-page offer site functional (Cloudflare free-plan safe).
  headers.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
      "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com",
      "font-src 'self' https://cdnjs.cloudflare.com data:",
      'img-src \'self\' https://imagedelivery.net data:',
      'connect-src \'self\' https://cloudflareinsights.com',
      'frame-ancestors \'self\'',
      "form-action 'self' mailto:",
    ].join('; '),
  );

  const contentType = headers.get('content-type');
  const cache = opts?.pathname ? cacheControlFor(opts.pathname, contentType) : null;
  if (cache) headers.set('Cache-Control', cache);

  if (opts?.noindex) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  } else if (response.status === 200 && contentType?.includes('text/html')) {
    // Never noindex successful HTML — Search Console treats X-Robots-Tag: noindex as an exclusion.
    headers.delete('X-Robots-Tag');
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    const location = canonicalLocation(url);
    if (location) return canonicalRedirectResponse(location);

    // Serve the 404 document with a real 404 — never 200 or a client redirect.
    if (isNotFoundDocumentPath(url.pathname)) {
      const asset = await env.ASSETS.fetch(new URL('/404.html', url.origin));
      return withSecurityHeaders(
        new Response(asset.body, {
          status: 404,
          statusText: 'Not Found',
          headers: asset.headers,
        }),
        { noindex: true, pathname: url.pathname },
      );
    }

    const response = await fetchAsset(env, request, url);
    return withSecurityHeaders(response, { pathname: url.pathname });
  },
};
