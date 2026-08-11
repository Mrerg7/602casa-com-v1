import { canonicalLocation, canonicalRedirectResponse } from './canonical';

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const location = canonicalLocation(new URL(request.url));
    if (location) return canonicalRedirectResponse(location);

    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');

    // Never noindex successful HTML — Search Console treats X-Robots-Tag: noindex as an exclusion.
    if (response.status === 200 && headers.get('content-type')?.includes('text/html')) {
      headers.delete('X-Robots-Tag');
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
