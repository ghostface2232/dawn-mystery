import type { IncomingMessage, ServerResponse } from 'node:http';
import { isIP } from 'node:net';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { promptParts, schemas, withDeadline } from '../src/llm/protocol';
import type { CompletionAdapter } from '../src/llm/protocol';
import { createProvider, OpenRouterError } from '../src/llm/providers';
import type { ProviderConfig } from '../src/llm/providers';
import { VertexError } from '../src/llm/vertex';

const completePath = '/api/llm/complete';
const statusPath = '/api/llm/status';
const payloadSchema = z.strictObject({
  kind: z.enum(['interrogation', 'scene']),
  prompt: promptParts,
  schema: z.record(z.string(), z.unknown()),
});

export interface HandlerOptions {
  provider?: ProviderConfig;
  fetch?: typeof fetch;
  host?: string;
  /** Return a stable verified caller identity, or null to deny the request. */
  authorize?: (request: IncomingMessage) => string | null | Promise<string | null>;
  allowedOrigins?: readonly string[];
  maxRequestBytes?: number;
  requestsPerMinute?: number;
  timeoutMs?: number;
}

function loopback(host: string) {
  if (host === 'localhost') return true;
  const address = host.replace(/^::ffff:/, '');
  return address === '::1' || (isIP(address) === 4 && address.startsWith('127.'));
}

export function authorizeLoopback(request: IncomingMessage): boolean {
  const address = request.socket.remoteAddress?.replace(/^::ffff:/, '');
  return loopback(address ?? '');
}

function send(response: ServerResponse, status: number, body: object) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}

class RequestTooLarge extends Error {}

async function readRequest(request: IncomingMessage, limit: number): Promise<unknown> {
  if (Number(request.headers['content-length']) > limit) throw new RequestTooLarge();
  let bytes = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
    bytes += buffer.length;
    if (bytes > limit) throw new RequestTooLarge();
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks, bytes).toString('utf8'));
}

function minuteLimiter(maxRequests: number) {
  let minute = -1;
  const clients = new Map<string, number>();
  return (client: string) => {
    const current = Math.floor(Date.now() / 60_000);
    if (current !== minute) {
      clients.clear();
      minute = current;
    }
    const count = clients.get(client) ?? 0;
    if (count >= maxRequests || (!clients.has(client) && clients.size >= 10_000)) return false;
    clients.set(client, count + 1);
    return true;
  };
}

export function createRequestHandler(options: HandlerOptions = {}) {
  const adapter: CompletionAdapter = createProvider(options.provider ?? { provider: 'ollama' }, options.fetch);
  const allowedOrigins = new Set(options.allowedOrigins);
  const externalOrigin = [...allowedOrigins].some(origin => {
    const hostname = new URL(origin).hostname;
    return !loopback(hostname.replace(/^\[|\]$/g, ''));
  });
  if ((!loopback(options.host ?? '127.0.0.1') || externalOrigin) && !options.authorize) {
    throw new Error('A public listener requires an authentication hook');
  }
  const maxRequestBytes = options.maxRequestBytes ?? 128 * 1024;
  const allowRequest = minuteLimiter(options.requestsPerMinute ?? 30);
  const provider = options.provider;
  const localGemma = (!provider || provider.provider === 'ollama') &&
    (!provider?.model || provider.model === 'gemma4:31b' || provider.model === 'g31:latest');
  const timeout = options.timeoutMs ?? (localGemma ? 180_000 : 15_000);

  return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Vary', 'Origin');
    try {
      const origin = request.headers.origin;
      const forwarded = Object.keys(request.headers).some(key => key === 'forwarded' || key.startsWith('x-forwarded-'));
      const remote = request.socket.remoteAddress?.replace(/^::ffff:/, '') ?? '';
      const local = authorizeLoopback(request) && !options.authorize && !forwarded;
      const host = request.headers.host;
      const localHost = host && /^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])(?::\d+)?$/i.test(host);
      if ((!local && (!options.authorize || !origin)) || (local && host && !localHost) ||
        (origin && !allowedOrigins.has(origin) && !(local && localHost && origin === 'http://' + host))) {
        send(response, 403, { error: 'Origin denied' });
        return;
      }
      if (origin) {
        response.setHeader('Access-Control-Allow-Origin', origin);
        response.setHeader('Access-Control-Allow-Credentials', 'true');
      }
      if (request.url !== completePath && request.url !== statusPath) {
        send(response, 404, { error: 'Unknown route' });
        return;
      }
      if (request.method === 'OPTIONS' && origin) {
        response.writeHead(204, {
          'Access-Control-Allow-Methods': request.url === completePath ? 'POST, OPTIONS' : 'GET, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        });
        response.end();
        return;
      }
      const caller = local ? remote : await options.authorize?.(request);
      if (typeof caller !== 'string' || !caller.trim()) {
        send(response, 403, { error: 'Unauthorized' });
        return;
      }
      if (!allowRequest(caller)) {
        response.setHeader('Retry-After', '60');
        send(response, 429, { error: 'Rate limit exceeded' });
        return;
      }

      const controller = new AbortController();
      const disconnected = () => controller.abort();
      response.once('close', disconnected);
      if (response.destroyed) disconnected();
      try {
        if (request.url === statusPath && request.method === 'GET') {
          const active = await withDeadline(timeout, controller.signal, (signal) => adapter.status(signal))
            .catch(() => null);
          if (!response.destroyed) {
            send(response, 200, active
              ? { mode: 'llm', ...active }
              : { mode: 'scripted', provider: 'scripted', model: null });
          }
          return;
        }
        if (request.url !== completePath || request.method !== 'POST') {
          response.setHeader('Allow', request.url === completePath ? 'POST, OPTIONS' : 'GET, OPTIONS');
          send(response, 405, { error: 'Method not allowed' });
          return;
        }
        if (request.headers['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
          send(response, 415, { error: 'Expected application/json' });
          return;
        }

        let body: unknown;
        try {
          body = await readRequest(request, maxRequestBytes);
        } catch (error) {
          if (!response.destroyed) {
            if (error instanceof RequestTooLarge) {
              response.setHeader('Connection', 'close');
              send(response, 413, { error: 'Request too large' });
            } else {
              send(response, 400, { error: 'Invalid JSON body' });
            }
          }
          return;
        }
        const parsed = payloadSchema.safeParse(body);
        if (!parsed.success || !isDeepStrictEqual(parsed.data.schema, schemas[parsed.data.kind])) {
          send(response, 400, { error: 'Invalid completion request' });
          return;
        }

        function frame(body: object) {
          if (response.destroyed) return;
          if (!response.headersSent) response.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
          response.write(JSON.stringify(body) + '\n');
        }
        try {
          const completion = await withDeadline(timeout, controller.signal, (signal, deadlineAt) =>
            adapter.complete(parsed.data, signal, (text) => {
              if (!signal.aborted) frame({ type: 'delta', text });
            }, deadlineAt));
          frame({ type: 'done', usage: completion.usage });
          response.end();
        } catch (error) {
          if (response.destroyed) return;
          const detail = error instanceof OpenRouterError || error instanceof VertexError ? error.message : undefined;
          if (response.headersSent) {
            frame({ type: 'error', error: detail });
            response.end();
          } else {
            send(response, 502, { error: detail ?? 'Provider unavailable' });
          }
        }
      } finally {
        response.removeListener('close', disconnected);
      }
    } catch {
      if (!response.destroyed && !response.headersSent) send(response, 500, { error: 'Request failed' });
      else if (!response.destroyed) response.end();
    }
  };
}
