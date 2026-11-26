import { createServer } from 'node:http';
import { once } from 'node:events';
import { readServerConfig } from '../../server/config';
import { createRequestHandler } from '../../server/handler';

export async function startProxy() {
  const config = readServerConfig();
  if (config.provider?.provider !== 'ollama') throw new Error('Evaluation requires local Ollama');
  const model = config.provider.model ?? 'gemma4:31b';
  const timeoutMs = config.timeoutMs ?? 180_000;
  const server = createServer(createRequestHandler({
    ...config, provider: { ...config.provider, model }, timeoutMs, requestsPerMinute: 600,
  }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected TCP listener');
  return {
    model, timeoutMs, proxyUrl: 'http://127.0.0.1:' + address.port + '/api/llm',
    close: () => new Promise<void>(resolve => {
      server.close(() => resolve());
      server.closeAllConnections();
    }),
  };
}
