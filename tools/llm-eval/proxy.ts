import { createServer } from 'node:http';
import { once } from 'node:events';
import { readServerConfig } from '../../server/config';
import { createRequestHandler } from '../../server/handler';
import { providerModel } from '../../src/llm/providers';

export async function startProxy() {
  const config = readServerConfig();
  const provider = config.provider.provider;
  const model = providerModel(config.provider);
  const timeoutMs = (config.timeoutMs ?? 180_000) + 5_000;
  const server = createServer(createRequestHandler({ ...config, requestsPerMinute: 600 }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected TCP listener');
  return {
    provider, model, timeoutMs, proxyUrl: 'http://127.0.0.1:' + address.port + '/api/llm',
    close: () => new Promise<void>(resolve => {
      server.close(() => resolve());
      server.closeAllConnections();
    }),
  };
}
