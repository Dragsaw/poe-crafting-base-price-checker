// An allow-list, so no cookie-bearing header (`set-cookie`, `cookie`) can reach a line.

import type { HttpResponse } from '@poe/contracts';

import { FETCH_LANE, SEARCH_LANE } from '../endpoints.ts';
import { rateLimitPolicyOf, ruleNames } from '../rate-limit-headers.ts';

const HINT_HEADERS = ['cf-ray', 'server', 'cf-mitigated', 'content-type'] as const;
const BODY_SNIPPET_MAX = 160;
const MISSING = '-';

export function legOf(lane: string): string {
  if (lane === SEARCH_LANE) {
    return 'search';
  }
  return lane === FETCH_LANE ? 'fetch' : lane;
}

function headerOf(headers: Readonly<Record<string, string>>, name: string): string | undefined {
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === name) {
      return value;
    }
  }
  return undefined;
}

/** Quoted only when bare text would break the `k=v k=v` split. */
function field(key: string, value: string | undefined): string {
  const capped = value?.trim().slice(0, BODY_SNIPPET_MAX);
  if (capped === undefined || capped === '') {
    return `${key}=${MISSING}`;
  }
  return `${key}=${/[\s"]/.test(capped) ? JSON.stringify(capped) : capped}`;
}

export function parsedJson(body: string): { readonly ok: true; readonly value: unknown } | { readonly ok: false } {
  try {
    return { ok: true, value: JSON.parse(body) as unknown };
  } catch {
    return { ok: false };
  }
}

function propertyOf(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined;
}

/** From a JSON body only GGG's numeric `error.code`: the rest may quote the request. */
function bodyField(body: string): string | undefined {
  const parsed = parsedJson(body);
  if (parsed.ok) {
    const code = propertyOf(propertyOf(parsed.value, 'error'), 'code');
    return typeof code === 'number' && Number.isFinite(code) ? `error-code=${String(code)}` : undefined;
  }
  const collapsed = body.replaceAll(/\s+/g, ' ').trim();
  return collapsed === '' ? undefined : `body=${JSON.stringify(collapsed.slice(0, BODY_SNIPPET_MAX))}`;
}

export function describeEvidence(
  leg: string,
  response: HttpResponse,
): string {
  const { headers } = response;
  const fields = [
    `leg=${leg}`,
    `status=${String(response.status)}`,
    field('policy', rateLimitPolicyOf(headers)),
    field('rules', ruleNames(headers).join(',')),
    ...HINT_HEADERS.map((name) => field(name, headerOf(headers, name))),
  ];
  const extra = bodyField(response.body);
  if (extra !== undefined) {
    fields.push(extra);
  }
  return fields.join(' ');
}
