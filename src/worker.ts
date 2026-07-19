interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const CANONICAL_HOST = '602casa.com';

function canonicalRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  const canonical = new URL(url.pathname + url.search, `https://${CANONICAL_HOST}`);

  if (url.hostname !== CANONICAL_HOST || url.protocol !== 'https:') {
    return new Response(null, {
      status: 301,
      headers: {
        Location: canonical.toString(),
        'X-Robots-Tag': 'noindex',
      },
    });
  }

  return null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const redirect = canonicalRedirect(request);
    if (redirect) return redirect;

    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
