import { EventEmitter } from 'node:events';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { schemas } from '../src/llm/protocol';
import { providerModel, openRouterDefaultModel } from '../src/llm/providers';
import { createRequestHandler } from './index';
import { readProviderConfig } from './config';

const payload = {
  kind: 'interrogation',
  prompt: { system: 'Rules', data: '{"task":"write dialogue"}' },
  schema: schemas.interrogation,
};

class ResponseStub extends EventEmitter {
  headersSent = false;
  destroyed = false;
  status = 0;
  chunks: string[] = [];
  headers = new Map<string, string>();

  setHeader(key: string, value: string) {
    this.headers.set(key.toLowerCase(), value);
  }

  writeHead(status: number, headers: Record<string, string> = {}) {
    this.status = status;
    this.headersSent = true;
    for (const [key, value] of Object.entries(headers)) this.setHeader(key, value);
  }

  write(text: string) {
    this.chunks.push(text);
  }

  end(text?: string) {
    if (text) this.write(text);
  }
}

async function request(
  handler: ReturnType<typeof createRequestHandler>,
  {
    body = [JSON.stringify(payload)],
    headers = {},
    method = 'POST',
    url = '/api/llm/complete',
    remote = '127.0.0.1',
  }: {
    body?: string[]; headers?: Record<string, string>; method?: string; url?: string; remote?: string;
  } = {},
) {
  const incoming = Object.assign(Readable.from(body), {
    headers: { 'content-type': 'application/json', ...headers }, method, url, socket: { remoteAddress: remote },
  }) as unknown as IncomingMessage;
  const response = new ResponseStub();
  await handler(incoming, response as unknown as ServerResponse);
  return response;
}

describe('proxy request handler', () => {
  it('requires an OpenRouter credential, selects the catalog default, and rejects an explicitly empty model', () => {
    expect(() => readProviderConfig({ LLM_PROVIDER: 'openrouter' })).toThrow(/^OPENROUTER_API_KEY is required/);
    const env = { LLM_PROVIDER: 'openrouter', OPENROUTER_API_KEY: 'mock-credential' };
    expect(providerModel(readProviderConfig(env))).toBe(openRouterDefaultModel);
    expect(() => readProviderConfig({ ...env, LLM_MODEL: ' ' })).toThrow(/^LLM_MODEL is empty/);
    expect(readProviderConfig({
      ...env, LLM_MODEL: ' google/gemini-3.8-flash ', OPENROUTER_HTTP_REFERER: 'https://game.invalid',
      OPENROUTER_APP_TITLE: 'Test game',
    })).toMatchObject({
      model: 'google/gemini-3.8-flash', attribution: { referer: 'https://game.invalid', title: 'Test game' },
    });
  });

  it.each([
    [401, 'authentication failed'], [402, 'insufficient credits'], [429, 'rate limit reached'],
    [500, 'service temporarily unavailable'], [503, 'service temporarily unavailable'],
  ])('returns a safe OpenRouter diagnostic for HTTP %s', async (status, detail) => {
    const provider = readProviderConfig({ LLM_PROVIDER: 'openrouter', OPENROUTER_API_KEY: 'mock-credential' });
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      error: { code: status, message: 'upstream detail with mock-credential' },
    }, { status }));
    const result = await request(createRequestHandler({ provider, fetch: fetcher }));
    expect(result.status).toBe(502);
    expect(JSON.parse(result.chunks.join('')).error).toContain('OpenRouter HTTP ' + status + ': ' + detail);
    expect(result.chunks.join('')).not.toContain('mock-credential');
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('gets provider configuration from the environment and forwards only server-owned selection', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      message: { content: '{"speech":"안녕하세요"}' },
      prompt_eval_count: 25,
      eval_count: 10,
    }));
    const provider = readProviderConfig({ LLM_PROVIDER: 'ollama', LLM_MODEL: 'test-model', LLM_BASE_URL: 'http://mock.invalid' });
    const handler = createRequestHandler({ provider, fetch: fetcher });
    const result = await request(handler);
    expect(result.status).toBe(200);
    expect(result.headers.get('content-type')).toBe('application/x-ndjson');
    expect(result.chunks.map((line) => JSON.parse(line))).toEqual([
      { type: 'delta', text: '{"speech":"안녕하세요"}' },
      { type: 'done', usage: { inputTokens: 25, outputTokens: 10, estimatedCostUsd: 0 } },
    ]);
    expect(fetcher.mock.calls[0]![0]).toBe('http://mock.invalid/api/chat');
    expect(JSON.parse(fetcher.mock.calls[0]![1]!.body as string)).toMatchObject({
      model: 'test-model',
      format: payload.schema,
    });

    const override = await request(handler, { body: [JSON.stringify({ ...payload, provider: 'gemini', model: 'other' })] });
    expect(override.status).toBe(400);
    const customSchema = await request(handler, { body: [JSON.stringify({ ...payload, schema: { type: 'string' } })] });
    expect(customSchema.status).toBe(400);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('reports the default local provider and model when reachable', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ models: [{ model: 'gemma4:31b' }] }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    const handler = createRequestHandler({ fetch: fetcher });
    const opts = { method: 'GET', url: '/api/llm/status' };
    const active = await request(handler, opts);
    expect(JSON.parse(active.chunks.join(''))).toEqual({ mode: 'llm', provider: 'ollama', model: 'gemma4:31b' });
    const inactive = await request(handler, opts);
    expect(JSON.parse(inactive.chunks.join(''))).toEqual({ mode: 'scripted', provider: 'scripted', model: null });
  });

  it('enforces declared and incremental UTF-8 request limits', async () => {
    const fetcher = vi.fn<typeof fetch>();
    const handler = createRequestHandler({ maxRequestBytes: 10, fetch: fetcher });
    expect((await request(handler, { body: [], headers: { 'content-length': '11' } })).status).toBe(413);
    expect((await request(handler, { body: ['가나', '다라'] })).status).toBe(413);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('rejects malformed and unsupported request bodies before fetching', async () => {
    const fetcher = vi.fn<typeof fetch>();
    const handler = createRequestHandler({ fetch: fetcher });
    expect((await request(handler, { body: ['{"bad":'] })).status).toBe(400);
    expect((await request(handler, { headers: { 'content-type': 'text/plain' } })).status).toBe(415);
    expect((await request(handler, { method: 'GET' })).status).toBe(405);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('rate limits each IP and resets at the next minute', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T01:00:00Z'));
      const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json({ models: [] }));
      const handler = createRequestHandler({ requestsPerMinute: 1, fetch: fetcher });
      const opts = { method: 'GET', url: '/api/llm/status' };
      expect((await request(handler, opts)).status).toBe(200);
      expect((await request(handler, { ...opts, remote: '::ffff:127.0.0.1' })).status).toBe(429);
      expect((await request(handler, { ...opts, remote: '127.0.0.2' })).status).toBe(200);
      vi.setSystemTime(new Date('2026-01-01T01:01:00Z'));
      expect((await request(handler, opts)).status).toBe(200);
      expect(fetcher).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('allows only loopback by default and supports a replacement authorize hook', async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json({ models: [] }));
    const opts = {
      method: 'GET', url: '/api/llm/status', remote: '192.0.2.1', headers: { 'x-forwarded-for': '127.0.0.1' },
    };
    expect((await request(createRequestHandler({ fetch: fetcher }), opts)).status).toBe(403);
    expect(fetcher).not.toHaveBeenCalled();
    const authorize = vi.fn(async (incoming: IncomingMessage) => incoming.headers.authorization === 'Example ticket' ? 'player-one' : null);
    const handler = createRequestHandler({ fetch: fetcher, authorize, allowedOrigins: ['https://game.invalid'] });
    expect((await request(handler, opts)).status).toBe(403);
    expect((await request(handler, { ...opts, headers: { origin: 'https://game.invalid', authorization: 'Example ticket' } })).status).toBe(200);
    expect(authorize).toHaveBeenCalledOnce();
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('requires authentication before binding a public listener', () => {
    expect(() => createRequestHandler({ host: '0.0.0.0' })).toThrow(/authentication/);
    expect(() => createRequestHandler({ allowedOrigins: ['https://game.invalid'] })).toThrow(/authentication/);
    expect(() => createRequestHandler({ host: '::' })).toThrow(/authentication/);
    expect(() => createRequestHandler({ host: '::1' })).not.toThrow();
  });

  it('separates verified callers behind one proxy and ignores forwarded identities', async () => {
    const origin = 'https://game.invalid';
    const handler = createRequestHandler({
      host: '0.0.0.0', allowedOrigins: [origin], requestsPerMinute: 1,
      authorize: req => ({ a: 'player-one', b: 'player-two' })[req.headers.authorization as 'a' | 'b'] ?? null,
      fetch: async () => Response.json({ models: [] }),
    });
    const opts = { method: 'GET', url: '/api/llm/status' };
    expect((await request(handler, { ...opts, headers: { authorization: 'a' } })).status).toBe(403);
    expect((await request(handler, { ...opts, headers: { origin } })).status).toBe(403);
    for (const [token, ip, expected] of [['a', '192.0.2.1', 200], ['a', '192.0.2.2', 429], ['b', '192.0.2.1', 200]] as const) {
      const headers = { authorization: token, origin, 'x-forwarded-for': ip };
      expect((await request(handler, { ...opts, headers })).status).toBe(expected);
    }
    expect((await request(createRequestHandler(), { ...opts, headers: { 'x-forwarded-for': '127.0.0.1' } })).status).toBe(403);
  });

  it('applies the CORS allowlist to preflight and regular requests', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ models: [] }));
    const handler = createRequestHandler({ fetch: fetcher, authorize: () => 'test-player', allowedOrigins: ['https://game.invalid'] });
    expect((await request(handler, { method: 'OPTIONS', headers: { origin: 'https://other.invalid' } })).status).toBe(403);
    const allowed = await request(handler, { method: 'OPTIONS', headers: { origin: 'https://game.invalid' } });
    expect(allowed.status).toBe(204);
    expect(allowed.headers.get('access-control-allow-origin')).toBe('https://game.invalid');
    expect(allowed.headers.get('access-control-allow-headers')).toContain('Authorization');
    expect(fetcher).not.toHaveBeenCalled();
    expect((await request(handler, { headers: { origin: 'https://other.invalid' } })).status).toBe(403);
    const status = await request(handler, {
      method: 'GET', url: '/api/llm/status', headers: { origin: 'https://game.invalid' },
    });
    expect(status.status).toBe(200);
    expect(status.headers.get('access-control-allow-origin')).toBe('https://game.invalid');
  });

  it('returns generic errors without relaying provider responses', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response('upstream detail', { status: 503 }));
    const result = await request(createRequestHandler({ fetch: fetcher }));
    expect(result.status).toBe(502);
    expect(result.chunks.join('')).not.toContain('upstream detail');
  });
});
