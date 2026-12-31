import { z } from 'zod';

import type { Scores } from './decision.ts';
import { type Ask, MODEL_ID, questionKey } from './questions.ts';
import type { Result } from '../json-files/result.ts';

/** One request to the AI service at a time, with retry and spend limits (AD-52, *HTTP contract* and *Limits*). */

export const SERVICE_URL = 'https://api.typesafe.ai/v1/systemone';
export const MAX_REQUESTS = 100;
export const MAX_INPUT_TOKENS = 1_800_000;
export const MAX_ATTEMPTS = 5;

const BACKOFF_MS = [2000, 4000, 8000, 15_000] as const;
/** A longer `setTimeout` delay overflows and fires at once. */
const MAX_TIMER_MS = 2_147_483_647;
const REQUEST_TIMEOUT_MS = 180_000;

export interface HttpRequest {
  readonly url: string;
  readonly method: 'POST';
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

export interface HttpAnswer {
  readonly status: number;
  /** The `Retry-After` header. */
  readonly retryAfter: string | undefined;
  /** Reads and parses the body. May reject. */
  readonly json: () => Promise<unknown>;
}

export type HttpPort = (request: HttpRequest) => Promise<HttpAnswer>;

export interface ServicePorts {
  readonly http: HttpPort;
  readonly sleep: (ms: number) => Promise<void>;
  readonly now: () => Date;
  /** Receives one line for the operator. */
  readonly notify: (message: string) => void;
}

/** The real port. A redirect is an answer like any other, so the key goes to one host only. */
export const fetchPort: HttpPort = async ({ url, ...init }) => {
  const response = await fetch(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  return {
    status: response.status,
    retryAfter: response.headers.get('retry-after') ?? undefined,
    json: () => response.json(),
  };
};

const ResponseSchema = z.looseObject({
  model: z.string(),
  answers: z.record(z.string(), z.unknown()),
  usage: z.looseObject({ input_tokens: z.int().nonnegative(), output_tokens: z.int().nonnegative() }),
});

const AnswerSchema = z.looseObject({ type: z.literal('noul'), noul: z.number().min(0).max(1) });

const SAFE_WORD = /^\w{1,40}$/;
const SAFE_MODEL = /^[\w.-]{1,60}$/;

const codeOf = (value: unknown): unknown => (typeof value === 'object' && value !== null && 'code' in value ? value.code : undefined);

/** Never the message: an invalid-header error of `fetch` quotes the API key. */
export function describeThrown(error: unknown): string {
  return (error instanceof Error) ? [error.name, codeOf(error), codeOf(error.cause)].filter((word): word is string => typeof word === 'string' && SAFE_WORD.test(word)).join(' ') || 'unknown error' : 'unknown error';
}

/** `Retry-After` is seconds or an HTTP date; without a readable one the wait doubles up to 15 s. */
export function retryWaitMs(attempt: number, retryAfter: string | undefined, now: Date): number {
  const value = retryAfter?.trim() ?? '';
  if (/^\d+$/.test(value)) {
    return Math.min(Number(value) * 1000, MAX_TIMER_MS);
  }
  // `Date.parse` also reads `-5` as a date, so the weekday must come first.
  const at = /^[a-z]{3,9},? /i.test(value) ? Date.parse(value) : NaN;
  return Number.isNaN(at) ? (BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length) - 1] ?? 0) : Math.min(Math.max(0, at - now.getTime()), MAX_TIMER_MS);
}

const isRetried = (status: number): boolean => status === 429 || (status >= 500 && status <= 599);

type ServiceResponse = z.infer<typeof ResponseSchema>;

async function readResponse(answer: HttpAnswer): Promise<Result<ServiceResponse>> {
  let data: unknown;
  try {
    data = await answer.json();
  } catch (error) {
    return { ok: false, error: `the answer cannot be read: ${describeThrown(error)}` };
  }
  const parsed = ResponseSchema.safeParse(data);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: 'the answer does not have the response format of AD-52' };
}

const noulOf = (answer: unknown): number | undefined => AnswerSchema.safeParse(answer).data?.noul;

/** The scores of the triples with two good answers, and the first bad answer if there is one. */
export interface BatchAnswer {
  readonly scores: ReadonlyMap<string, Scores>;
  readonly problem: string | undefined;
}

/** A missing or malformed answer is a problem, never a "no". The text names the question, which this tool wrote. */
function scoresOf(asks: readonly Ask[], answers: ServiceResponse['answers']): BatchAnswer {
  const scores = new Map<string, Scores>();
  let problem: string | undefined;
  for (const { triple } of asks) {
    const clashKey = questionKey(triple.key, 'no_clash');
    const synergyKey = questionKey(triple.key, 'single_build_synergy');
    const noClash = noulOf(answers[clashKey]);
    const synergy = noulOf(answers[synergyKey]);
    if (noClash === undefined || synergy === undefined) {
      const bad = noClash === undefined ? clashKey : synergyKey;
      problem ??= `the answer to ${bad} is ${Object.hasOwn(answers, bad) ? 'malformed' : 'missing'}`;
    } else {
      scores.set(triple.key, { no_clash: noClash, single_build_synergy: synergy });
    }
  }
  return { scores, problem };
}

/** The one error code that the service documents. The documentation does not say which field holds it. */
const TOO_LARGE = 'max_tokens_exceeded';

/** Prints this tool's own word only, because an error body can quote the request. */
async function describeRefusal(answer: HttpAnswer): Promise<string> {
  if (answer.status !== 400) {
    return '';
  }
  try {
    return JSON.stringify(await answer.json()).includes(TOO_LARGE) ? ` (${TOO_LARGE}: the request is too large)` : '';
  } catch {
    return '';
  }
}

/** What a run has spent. A failed attempt counts as a request. */
interface Spent {
  readonly requests: number;
  readonly inputTokens: number;
}

const RESUME = 'the finished answers are saved, so a new run continues from here';

function limitReached({ requests, inputTokens }: Spent): string | undefined {
  if (requests >= MAX_REQUESTS) {
    return `stopped at the limit of ${String(MAX_REQUESTS)} requests; ${RESUME}`;
  }
  return inputTokens >= MAX_INPUT_TOKENS ? `stopped at the limit of ${String(MAX_INPUT_TOKENS)} input tokens; ${RESUME}` : undefined;
}

export interface Service {
  /** Asks about up to one batch of triples of one jewel type. */
  readonly ask: (asks: readonly [Ask, ...Ask[]]) => Promise<Result<BatchAnswer>>;
  readonly spent: () => Spent;
}

/** The triples of one request share the state of the first one. */
export function bodyOf(asks: readonly [Ask, ...Ask[]]): string {
  const questions: Ask['questions'] = Object.fromEntries(asks.flatMap((one) => Object.entries(one.questions)));
  return JSON.stringify({ model: MODEL_ID, state: asks[0].state, questions });
}

export function createService(apiKey: string, ports: ServicePorts): Service {
  let spent: Spent = { requests: 0, inputTokens: 0 };
  const headers = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };

  const send = async (body: string, attempt = 1): Promise<Result<HttpAnswer>> => {
    const limit = limitReached(spent);
    if (limit !== undefined) {
      return { ok: false, error: limit };
    }
    spent = { ...spent, requests: spent.requests + 1 };
    let answer: HttpAnswer;
    try {
      answer = await ports.http({ url: SERVICE_URL, method: 'POST', headers, body });
    } catch (error) {
      return { ok: false, error: `the request failed: ${describeThrown(error)}` };
    }
    const { status } = answer;
    if (status >= 200 && status <= 299) {
      return { ok: true, value: answer };
    }
    if (!isRetried(status) || attempt >= MAX_ATTEMPTS) {
      return { ok: false, error: `the service answered HTTP ${String(status)} on attempt ${String(attempt)}${await describeRefusal(answer)}` };
    }
    const wait = retryWaitMs(attempt, answer.retryAfter, ports.now());
    ports.notify(`HTTP ${String(status)}; the next attempt starts in ${String(Math.ceil(wait / 1000))} s`);
    await ports.sleep(wait);
    return send(body, attempt + 1);
  };

  const ask: Service['ask'] = async (asks) => {
    const sent = await send(bodyOf(asks));
    const response = sent.ok ? await readResponse(sent.value) : sent;
    if (!response.ok) {
      return response;
    }
    const { model, answers, usage } = response.value;
    spent = { ...spent, inputTokens: spent.inputTokens + usage.input_tokens };
    // Refused before it is stored: the quality gate judged MODEL_ID only (AD-52).
    if (model !== MODEL_ID) {
      const name = SAFE_MODEL.test(model) && !model.includes(apiKey) ? model : 'another model';
      return { ok: false, error: `the service answered with ${name}, not with ${MODEL_ID}` };
    }
    return { ok: true, value: scoresOf(asks, answers) };
  };

  return { ask, spent: () => spent };
}
