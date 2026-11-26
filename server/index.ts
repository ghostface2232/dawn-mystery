import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { readServerConfig } from './config';
import { serveGameFile } from './game-files';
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
  }, (request, response) => {
    if (request.url?.startsWith('/api/')) {
      void handler(request, response);
    } else {
      void serveGameFile(request, response).catch(() => {
        if (response.destroyed) return;
        if (!response.headersSent) response.writeHead(500);
        response.end();
      });
    }
  });
  server.listen(Number(process.env.LLM_PORT || 0), host, () => {
    const address = server.address();
    if (address && typeof address === 'object') {
      const hostname = address.family === 'IPv6' ? '[' + address.address + ']' : address.address;
      console.log('Game and LLM proxy listening at http://' + hostname + ':' + address.port);
    }
  });
}
