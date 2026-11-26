import { generateKeyPairSync, verify } from 'node:crypto';
import type { KeyObject } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createBrain } from '../src/llm';
import { schemas } from '../src/llm/protocol';
import type { CompletionRequest } from '../src/llm/protocol';
import { createProvider, providerModel } from '../src/llm/providers';
import { readProviderConfig } from './config';
import { interrogationFixture } from './fixtures';

const tokenUrl = 'https://oauth2.googleapis.com/token';
const model = 'gemini-3.5-flash-lite';
const modelPath = '/v1/projects/test-project/locations/global/publishers/google/models/' + model;
const completion: CompletionRequest = {
  kind: 'interrogation',
  prompt: { system: 'Rules', data: '질문' },
  schema: schemas.interrogation,
};
const serviceEmail = 'test-account@test-project.iam.gserviceaccount.com';
const keyId = 'throwaway-key-id';
const hidden = 'mock-sensitive-value';
const expectedText = '{"speech":"안녕하세요"}';
const env: NodeJS.ProcessEnv = { LLM_PROVIDER: 'vertex', GOOGLE_CLOUD_PROJECT: 'test-project' };
const signal = () => new AbortController().signal;

let directory: string;
let keyPair: { privateKey: KeyObject; publicKey: KeyObject };
let keyFile: string;

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), 'vertex-tests-'));
  keyPair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  keyFile = join(directory, 'vertex-key.json');
  writeFileSync(keyFile, JSON.stringify({
    type: 'service_account',
    client_email: serviceEmail,
    private_key_id: keyId,
    private_key: keyPair.privateKey.export({ type: 'pkcs8', format: 'pem' }),
    token_uri: 'https://ignore-this-field.invalid/token',
  }));
});

afterEach(() => vi.restoreAllMocks());
afterAll(() => rmSync(directory, { recursive: true, force: true }));

function config(overrides?: NodeJS.ProcessEnv) {
  return readProviderConfig({ ...env, GOOGLE_APPLICATION_CREDENTIALS: keyFile, ...overrides });
}

function tokenResponse(token = 'test-token', expiresIn = 3600) {
  return Response.json({ access_token: token, token_type: 'Bearer', expires_in: expiresIn });
}

function authorization(init?: RequestInit) {
  return new Headers(init?.headers).get('authorization');
}

function deferredResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((finish) => { resolve = finish; });
  return { promise, resolve };
}

function streamResponse() {
  const events = [
    { candidates: [{ content: { parts: [{ thought: true, text: 'internal' }, { text: '{"speech":"안' }] } }] },
    { candidates: [{ content: { parts: [{ text: '녕하세요"}' }] } }] },
    { usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 8, thoughtsTokenCount: 3, totalTokenCount: 111 } },
  ];
  const bytes = new TextEncoder().encode(events.map((event) => 'data: ' + JSON.stringify(event) + '\r\n\r\n').join(''));
  return new Response(new ReadableStream({
    start(controller) {
      // Two-byte chunks cross SSE, JSON, and Korean UTF-8 boundaries.
      for (let offset = 0; offset < bytes.length; offset += 2) controller.enqueue(bytes.slice(offset, offset + 2));
      controller.close();
    },
  }), { headers: { 'Content-Type': 'text/event-stream' } });
}

describe('Vertex AI provider', () => {
  it('validates the required environment and never includes the input in startup errors', () => {
    expect(() => readProviderConfig({ LLM_PROVIDER: 'vertex' })).toThrow(/^GOOGLE_CLOUD_PROJECT is required/);
    expect(() => readProviderConfig(env)).toThrow(/^GOOGLE_APPLICATION_CREDENTIALS is required/);
    expect(() => config({ GOOGLE_APPLICATION_CREDENTIALS: join(directory, hidden) }))
      .toThrow(/^Cannot read the service-account key file named by GOOGLE_APPLICATION_CREDENTIALS$/);

    const malformed = join(directory, 'malformed.json');
    for (const input of [
      '{' + hidden,
      JSON.stringify({ type: 'authorized_user', refresh_token: hidden }),
      JSON.stringify({ type: 'service_account', client_email: serviceEmail, private_key: hidden }),
      JSON.stringify({ type: 'service_account', client_email: hidden, private_key_id: 42, private_key: 'invalid' }),
    ]) {
      writeFileSync(malformed, input);
      expect(() => config({ GOOGLE_APPLICATION_CREDENTIALS: malformed }))
        .toThrow(/^Invalid service-account JSON key file named by GOOGLE_APPLICATION_CREDENTIALS$/);
    }
    expect(() => config({ GOOGLE_CLOUD_LOCATION: 'global.invalid' })).toThrow(/^Invalid GOOGLE_CLOUD_LOCATION$/);
    expect(() => config({ LLM_MODEL: 'publishers/google/models/not-a-model-id' })).toThrow(/^Invalid LLM_MODEL/);
  });

  it('signs the JWT and reuses its token on the status and streaming routes', async () => {
    const now = Date.UTC(2026, 10, 26);
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const provider = config({ LLM_BASE_URL: 'https://must-not-receive-auth.invalid' });
    expect(providerModel(provider)).toBe(model);
    const fetcher = vi.fn<typeof fetch>()
      .mockImplementationOnce(async (url, init) => {
        expect(url).toBe(tokenUrl);
        expect(init).toMatchObject({
          method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        });
        const body = init?.body as URLSearchParams;
        expect(body.get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer');
        const [header, claims, signature] = body.get('assertion')!.split('.');
        expect(JSON.parse(Buffer.from(header!, 'base64url').toString())).toEqual({
          alg: 'RS256', typ: 'JWT', kid: keyId,
        });
        expect(JSON.parse(Buffer.from(claims!, 'base64url').toString())).toEqual({
          iss: serviceEmail, scope: 'https://www.googleapis.com/auth/cloud-platform', aud: tokenUrl,
          iat: now / 1000, exp: now / 1000 + 3600,
        });
        expect(verify('RSA-SHA256', Buffer.from(header + '.' + claims), keyPair.publicKey,
          Buffer.from(signature!, 'base64url'))).toBe(true);
        return tokenResponse();
      })
      .mockResolvedValueOnce(Response.json({ totalTokens: 1 }))
      .mockImplementationOnce(async () => streamResponse());
    const adapter = createProvider(provider, fetcher);
    expect(await adapter.status(signal())).toEqual({ provider: 'vertex', model });
    const [statusUrl, statusInit] = fetcher.mock.calls[1]!;
    expect(statusUrl).toBe('https://aiplatform.googleapis.com' + modelPath + ':countTokens');
    expect(authorization(statusInit)).toBe('Bearer test-token');
    expect(JSON.parse(statusInit!.body as string)).toEqual({ contents: [{ role: 'user', parts: [{ text: 'ping' }] }] });

    const delta = vi.fn();
    const result = await adapter.complete(completion, signal(), delta);
    expect(result.text).toBe(expectedText);
    expect(delta.mock.calls.flat()).toEqual(['{"speech":"안', '녕하세요"}']);
    expect(result.usage).toMatchObject({ inputTokens: 100, outputTokens: 11 });
    expect(result.usage?.estimatedCostUsd).toBeCloseTo((100 * 0.30 + 11 * 2.50) / 1e6, 12);
    const [streamUrl, streamInit] = fetcher.mock.calls[2]!;
    expect(streamUrl).toBe('https://aiplatform.googleapis.com' + modelPath + ':streamGenerateContent?alt=sse');
    expect(streamInit).toMatchObject({
      method: 'POST', redirect: 'error',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-token' },
    });
    const body = JSON.parse(streamInit!.body as string);
    expect(body).toEqual({
      systemInstruction: { parts: [{ text: 'Rules' }] },
      contents: [{ role: 'user', parts: [{ text: '질문' }] }],
      generationConfig: {
        maxOutputTokens: 1024, responseMimeType: 'application/json', responseJsonSchema: completion.schema,
        thinkingConfig: { thinkingLevel: 'MINIMAL' },
      },
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it.each([
    ['asia-south1', 'asia-south1-aiplatform.googleapis.com', 'gemini-3.8-flash', { thinkingLevel: 'LOW' }],
    ['eu', 'aiplatform.eu.rep.googleapis.com', 'gemini-2.5-flash', { thinkingBudget: 0 }],
    ['global', 'aiplatform.googleapis.com', 'gemini-custom', undefined],
  ])('uses %s at %s with the thinking control for %s', async (location, host, modelId, thinking) => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse())
      .mockImplementationOnce(async () => streamResponse());
    const adapter = createProvider(config({
      GOOGLE_CLOUD_LOCATION: location, LLM_MODEL: modelId,
      LLM_INPUT_USD_PER_MILLION: '1', LLM_OUTPUT_USD_PER_MILLION: '2',
    }), fetcher);
    const result = await adapter.complete({ ...completion, kind: 'scene', schema: schemas.scene }, signal());
    const [url, init] = fetcher.mock.calls[1]!;
    expect(url).toBe('https://' + host + '/v1/projects/test-project/locations/' +
      location + '/publishers/google/models/' + modelId + ':streamGenerateContent?alt=sse');
    const { generationConfig } = JSON.parse(init!.body as string);
    expect(generationConfig.thinkingConfig).toEqual(thinking);
    expect(generationConfig.maxOutputTokens).toBe(8192);
    expect(generationConfig.responseJsonSchema).toEqual(schemas.scene);
    expect(result.usage?.estimatedCostUsd).toBeCloseTo(122 / 1e6, 12);
  });

  it('shares in-flight token exchanges and renews the cached token shortly before expiry', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(10_000);
    const first = deferredResponse();
    const fetcher = vi.fn<typeof fetch>()
      .mockImplementation(async () => streamResponse())
      .mockImplementationOnce(() => first.promise);
    const adapter = createProvider(config(), fetcher);
    const pending = [adapter.complete(completion, signal()), adapter.complete(completion, signal())];
    expect(fetcher).toHaveBeenCalledOnce();
    first.resolve(tokenResponse('first', 100));
    await Promise.all(pending);
    now.mockReturnValue(99_999);
    await adapter.complete(completion, signal());
    expect(fetcher.mock.calls.slice(1, 4).map(([, init]) => authorization(init))).toEqual([
      'Bearer first', 'Bearer first', 'Bearer first',
    ]);

    now.mockReturnValue(100_000);
    fetcher.mockResolvedValueOnce(tokenResponse('renewed'));
    await Promise.all([adapter.complete(completion, signal()), adapter.complete(completion, signal())]);
    expect(fetcher.mock.calls.filter(([url]) => url === tokenUrl)).toHaveLength(2);
    expect(fetcher.mock.calls.slice(5).map(([, init]) => authorization(init))).toEqual(['Bearer renewed', 'Bearer renewed']);
  });

  it('shares the 401 refresh across concurrent requests and retries both with the replacement', async () => {
    const delayedUnauthorized = deferredResponse();
    let delayed = false;
    let exchanges = 0;
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (url, init) => {
      if (url === tokenUrl) return tokenResponse(++exchanges === 1 ? 'first' : 'refreshed');
      if (authorization(init) === 'Bearer first' && !delayed) {
        delayed = true;
        return delayedUnauthorized.promise;
      }
      if (authorization(init) === 'Bearer first') return new Response(null, { status: 401 });
      return streamResponse();
    });
    const adapter = createProvider(config(), fetcher);
    const first = adapter.complete(completion, signal());
    const second = adapter.complete(completion, signal());
    expect((await second).text).toBe(expectedText);
    delayedUnauthorized.resolve(new Response(null, { status: 401 }));
    expect((await first).text).toBe(expectedText);
    expect(exchanges).toBe(2);
    expect(fetcher.mock.calls.filter(([url]) => url !== tokenUrl).map(([, init]) => authorization(init))).toEqual([
      'Bearer first', 'Bearer first', 'Bearer refreshed', 'Bearer refreshed',
    ]);
  });

  it.each([
    [401, undefined, 'authentication failed after refreshing'],
    [403, 'SERVICE_DISABLED', 'Vertex AI API is not enabled'],
    [403, 'IAM_PERMISSION_DENIED', 'service account lacks permission'],
    [403, undefined, 'access denied'],
    [429, undefined, 'rate limit or quota exceeded'],
    [500, undefined, 'service temporarily unavailable'],
    [503, undefined, 'service temporarily unavailable'],
  ])('sanitizes HTTP %s (%s) and falls back to authored dialogue', async (status, reason, detail) => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (url) => url === tokenUrl
      ? tokenResponse(hidden)
      : Response.json({ error: { message: hidden, details: [{ reason }] } }, { status }));
    const provider = config();
    const adapter = createProvider(provider, fetcher);
    const expected = 'Vertex AI HTTP ' + status + ': ' + detail;
    const error = await adapter.complete(completion, signal()).catch((error: Error) => error);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toContain(expected);
    expect(String(error)).not.toContain(hidden);
    expect(fetcher.mock.calls.filter(([url]) => url !== tokenUrl)).toHaveLength(status === 401 ? 2 : 1);
    expect(fetcher.mock.calls.filter(([url]) => url === tokenUrl)).toHaveLength(status === 401 ? 2 : 1);

    const brain = createBrain({ direct: provider, fetch: fetcher });
    expect((await brain.interrogate(interrogationFixture)).origin).toBe('scripted');
  });

  it('redacts token exchange failures and lets later requests obtain a token', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new Error(hidden))
      .mockResolvedValueOnce(tokenResponse())
      .mockImplementationOnce(async () => streamResponse());
    const adapter = createProvider(config(), fetcher);
    await expect(adapter.complete(completion, signal()))
      .rejects.toThrow(/^Vertex AI token exchange failed\. Check the service account key and access to Google OAuth\.$/);
    expect((await adapter.complete(completion, signal())).text).toBe(expectedText);
    expect(fetcher.mock.calls.map(([url]) => url === tokenUrl)).toEqual([true, true, false]);
  });
});
