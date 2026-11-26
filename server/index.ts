import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { readServerConfig } from './config';
import { createRequestHandler } from './handler';

export { createRequestHandler };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const requestedHost = process.env.LLM_HOST || '127.0.0.1';
  const host = requestedHost === 'localhost' ? '127.0.0.1' : requestedHost;
  const handler = createRequestHandler({ ...readServerConfig(), host });
  const server = createServer({
    requestTimeout: 15_000,
    headersTimeout: 10_000,
    connectionsCheckingInterval: 1_000,
  }, handler);
  server.listen(Number(process.env.LLM_PORT || 0), host, () => {
    const address = server.address();
    if (address && typeof address === 'object') console.log('LLM proxy listening on', address.address, address.port);
  });
}
