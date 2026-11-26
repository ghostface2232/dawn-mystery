import { EventEmitter } from 'node:events';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { schemas } from '../src/llm/protocol';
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
      .mockResolvedValueOnce(Response.json({ models: [{ model: 'qwen3:8b' }] }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    const handler = createRequestHandler({ fetch: fetcher });
    const opts = { method: 'GET', url: '/api/llm/status' };
    const active = await request(handler, opts);
    expect(JSON.parse(active.chunks.join(''))).toEqual({ mode: 'llm', provider: 'ollama', model: 'qwen3:8b' });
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
    const authorize = vi.fn(async (incoming: IncomingMessage) => incoming.headers.authorization === 'Example ticket');
    const handler = createRequestHandler({ fetch: fetcher, authorize });
    expect((await request(handler, opts)).status).toBe(403);
    expect((await request(handler, { ...opts, headers: { authorization: 'Example ticket' } })).status).toBe(200);
    expect(authorize).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('applies the CORS allowlist to preflight and regular requests', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ models: [] }));
    const handler = createRequestHandler({ fetch: fetcher, allowedOrigins: ['https://game.invalid'] });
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
