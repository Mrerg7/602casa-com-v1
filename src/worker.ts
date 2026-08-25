import {
  canonicalLocation,
  canonicalRedirectResponse,
  isNotFoundDocumentPath,
} from './canonical';

interface Env {
  ASSETS: { fetch(request: Request | URL): Promise<Response> };
}

const HSTS = 'max-age=31536000; includeSubDomains; preload';

async function fetchAsset(env: Env, request: Request, url: URL): Promise<Response> {
  // With html_handling=none, "/" does not auto-map to index.html — fetch it explicitly.
  if (url.pathname === '/' || url.pathname === '') {
    return env.ASSETS.fetch(new URL('/index.html', url.origin));
  }
  return env.ASSETS.fetch(request);
}

function withSecurityHeaders(response: Response, opts?: { noindex?: boolean }): Response {
  const headers = new Headers(response.headers);
  headers.set('Strict-Transport-Security', HSTS);

  if (opts?.noindex) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  } else if (response.status === 200 && headers.get('content-type')?.includes('text/html')) {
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
        { noindex: true },
      );
    }

    const response = await fetchAsset(env, request, url);
    return withSecurityHeaders(response);
  },
};
