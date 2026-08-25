import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canonicalLocation,
  canonicalRedirectResponse,
  directoryPath,
  isNotFoundDocumentPath,
} from './canonical.ts';

describe('directoryPath', () => {
  it('maps /index.html to /', () => {
    assert.equal(directoryPath('/index.html'), '/');
  });

  it('leaves other paths alone', () => {
    assert.equal(directoryPath('/'), '/');
    assert.equal(directoryPath('/404.html'), '/404.html');
  });
});

describe('canonicalLocation', () => {
  it('leaves the apex HTTPS homepage alone', () => {
    assert.equal(canonicalLocation(new URL('https://602casa.com/')), null);
  });

  it('does not redirect same-host /index.html (avoid GSC Page with redirect)', () => {
    assert.equal(canonicalLocation(new URL('https://602casa.com/index.html')), null);
  });

  it('redirects www to apex in one hop', () => {
    assert.equal(canonicalLocation(new URL('https://www.602casa.com/')), 'https://602casa.com/');
  });

  it('redirects HTTP to HTTPS', () => {
    assert.equal(canonicalLocation(new URL('http://602casa.com/')), 'https://602casa.com/');
  });

  it('collapses www + index.html to the homepage in one hop', () => {
    assert.equal(
      canonicalLocation(new URL('https://www.602casa.com/index.html')),
      'https://602casa.com/',
    );
  });

  it('preserves query strings', () => {
    assert.equal(
      canonicalLocation(new URL('https://www.602casa.com/?utm_source=gsc')),
      'https://602casa.com/?utm_source=gsc',
    );
  });

  it('redirects workers.dev to the canonical host', () => {
    assert.equal(
      canonicalLocation(new URL('https://602casa-com-v1.eric.workers.dev/')),
      'https://602casa.com/',
    );
  });
});

describe('canonicalRedirectResponse', () => {
  it('returns a 301 with no noindex header', () => {
    const response = canonicalRedirectResponse('https://602casa.com/');
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('Location'), 'https://602casa.com/');
    assert.equal(response.headers.get('X-Robots-Tag'), null);
  });
});

describe('isNotFoundDocumentPath', () => {
  it('detects 404 document aliases', () => {
    assert.equal(isNotFoundDocumentPath('/404'), true);
    assert.equal(isNotFoundDocumentPath('/404/'), true);
    assert.equal(isNotFoundDocumentPath('/404.html'), true);
    assert.equal(isNotFoundDocumentPath('/'), false);
    assert.equal(isNotFoundDocumentPath('/index.html'), false);
  });
});
