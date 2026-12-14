import { describe, expect, it } from 'vitest';

import { FETCH_LANE, SEARCH_LANE } from '../endpoints.ts';
import { describeEvidence, describeThrow, legOf } from './auth-evidence.ts';
import { response } from './test-support.ts';

const CLOUDFLARE_HEADERS = {
  Server: 'cloudflare',
  'CF-Ray': '8f1e2d3c4b5a6978-FRA',
  'cf-mitigated': 'challenge',
  'Content-Type': 'text/html',
};
const SEARCH_HEADERS = {
  'X-Rate-Limit-Policy': 'trade-search-request-limit',
  'X-Rate-Limit-Rules': 'Ip',
  'X-Rate-Limit-Ip': '5:10:60',
  'X-Rate-Limit-Ip-State': '1:10:0',
  'content-type': 'application/json',
};

describe('describeEvidence', () => {
  it('E1: a Cloudflare 403 on the fetch names the hints and a quoted body snippet', () => {
    const body = '<!DOCTYPE html>\n<html>\n  <head><title>Just a moment...</title></head></html>';

    expect(describeEvidence('fetch', response(403, CLOUDFLARE_HEADERS, body), ['Ip'])).toBe(
      'leg=fetch status=403 policy=- rules=- baseline=Ip cf-ray=8f1e2d3c4b5a6978-FRA server=cloudflare ' +
        'cf-mitigated=challenge content-type=text/html ' +
        'body="<!DOCTYPE html> <html> <head><title>Just a moment...</title></head></html>"',
    );
  });

  it('E2: a 2xx search under the baseline policy shows its rule names and no body', () => {
    expect(describeEvidence('search', response(200, SEARCH_HEADERS, '{"id":"S1"}'), ['Ip'])).toBe(
      'leg=search status=200 policy=trade-search-request-limit rules=Ip baseline=Ip cf-ray=- server=- ' +
        'cf-mitigated=- content-type=application/json',
    );
  });

  it('E3: a probe answer with more rule names than the baseline', () => {
    const live = { ...SEARCH_HEADERS, 'X-Rate-Limit-Rules': 'Account,Ip' };

    expect(describeEvidence('probe', response(200, live, '{}'), ['Ip'])).toContain(
      'leg=probe status=200 policy=trade-search-request-limit rules=Account,Ip baseline=Ip ',
    );
  });

  it('a body snippet is cut to 160 characters after its whitespace is collapsed', () => {
    const body = `  ${'a'.repeat(100)}\n\n\t${'b'.repeat(100)}  `;

    const evidence = describeEvidence('fetch', response(503, {}, body), undefined);

    const snippet = JSON.stringify(['a'.repeat(100), 'b'.repeat(59)].join(' '));
    expect(evidence).toContain('baseline=- ');
    expect(evidence.endsWith(` body=${snippet}`)).toBe(true);
  });

  it('an empty body and a JSON body give no snippet', () => {
    expect(describeEvidence('fetch', response(401, {}, ''), [])).not.toContain('body=');
    expect(describeEvidence('fetch', response(401, {}, '[1, 2]'), [])).not.toContain('body=');
  });

  it('a header value with a space is quoted', () => {
    const evidence = describeEvidence('fetch', response(403, { 'content-type': 'text/html; charset=UTF-8' }, ''), []);

    expect(evidence).toContain('content-type="text/html; charset=UTF-8"');
  });

  it('a rule name with a space is quoted, and a long header value is capped at 160 characters', () => {
    const headers = { 'x-rate-limit-rules': 'Ip,Odd Rule', server: 's'.repeat(300) };

    const evidence = describeEvidence('fetch', response(403, headers, ''), ['Ip']);

    expect(evidence).toContain('rules="Ip,Odd Rule" baseline=Ip ');
    expect(evidence).toContain(` server=${'s'.repeat(160)} `);
  });

  it("a JSON body gives GGG's numeric error code and nothing else from the body", () => {
    const body = JSON.stringify({ error: { code: 8, message: 'Unauthorized secret-value' } });

    const evidence = describeEvidence('fetch', response(401, {}, body), []);

    expect(evidence.endsWith(' error-code=8')).toBe(true);
    expect(evidence).not.toContain('secret-value');
    expect(describeEvidence('fetch', response(401, {}, '{"error":{"code":"8"}}'), [])).not.toContain('error-code');
  });

  it('reads no header outside the allow-list', () => {
    const headers = { 'set-cookie': 'POESESSID=secret-value', cookie: 'secret-value', 'x-echo': 'secret-value' };

    expect(describeEvidence('fetch', response(403, headers, ''), [])).not.toContain('secret-value');
  });
});

describe('describeThrow', () => {
  it('names the error class only, never its message', () => {
    const error = new TypeError('fetch failed: Cookie: POESESSID=secret-value');

    expect(describeThrow('probe', error)).toBe('leg=probe error=TypeError');
  });

  it('adds a system error code from the cause or the error, never free text', () => {
    const withCause = new TypeError('fetch failed', { cause: Object.assign(new Error('secret-value'), { code: 'ECONNRESET' }) });
    const withCode = Object.assign(new Error('secret-value'), { code: 'UND_ERR_SOCKET' });
    const withText = new TypeError('fetch failed', { cause: { code: 'secret value' } });

    expect(describeThrow('probe', withCause)).toBe('leg=probe error=TypeError cause=ECONNRESET');
    expect(describeThrow('probe', withCode)).toBe('leg=probe error=Error cause=UND_ERR_SOCKET');
    expect(describeThrow('probe', withText)).toBe('leg=probe error=TypeError');
  });

  it('a thrown non-error names its type', () => {
    expect(describeThrow('probe', 'secret-value')).toBe('leg=probe error=string');
  });
});

describe('legOf', () => {
  it('names the pricing lanes and passes any other lane through', () => {
    expect([legOf(SEARCH_LANE), legOf(FETCH_LANE), legOf('data')]).toEqual(['search', 'fetch', 'data']);
  });
});
