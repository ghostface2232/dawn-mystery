export interface VertexToken {
  value: string;
}

export interface VertexConfig {
  project: string;
  location: string;
  createTokenSource(fetcher: typeof fetch): {
    get(): Promise<VertexToken>;
    reject(token: VertexToken): void;
  };
}

export const vertexDefaultModel = 'gemini-3.5-flash-lite';

export class VertexError extends Error {}

async function responseError(response: Response) {
  const { status } = response;
  let detail = 'request failed';
  if (status === 401) detail = 'authentication failed after refreshing the access token';
  if (status === 429) detail = 'rate limit or quota exceeded';
  if (status >= 500) detail = 'service temporarily unavailable';
  if (status === 403) {
    const payload = await response.json().catch(() => undefined) as {
      error?: { message?: unknown; details?: { reason?: unknown }[] };
    } | undefined;
    const error = payload?.error;
    const details = Array.isArray(error?.details) ? error.details : [];
    const message = typeof error?.message === 'string' ? error.message : '';
    if (details.some((entry) => entry?.reason === 'SERVICE_DISABLED') ||
      /(?:aiplatform\.googleapis\.com|vertex ai api).*(?:disabled|not enabled|has not been used)/i.test(message)) {
      detail = 'Vertex AI API is not enabled for the project';
    } else if (details.some((entry) => entry?.reason === 'IAM_PERMISSION_DENIED') ||
      /aiplatform\.endpoints\.predict|permission.*denied|does not have permission/i.test(message)) {
      detail = 'service account lacks permission to call the model. Check roles/aiplatform.user';
    } else {
      detail = 'access denied. Check API enablement and the service account permissions';
    }
  } else {
    void response.body?.cancel().catch(() => {});
  }
  return new VertexError('Vertex AI HTTP ' + status + ': ' + detail);
}

export function vertexTransport(config: VertexConfig, model: string, fetcher: typeof fetch) {
  const { project, location } = config;
  const host = location === 'global' ? 'aiplatform.googleapis.com'
    : location === 'us' || location === 'eu' ? 'aiplatform.' + location + '.rep.googleapis.com'
    : location + '-aiplatform.googleapis.com';
  const modelUrl = 'https://' + host + '/v1/projects/' + encodeURIComponent(project) +
    '/locations/' + encodeURIComponent(location) + '/publishers/google/models/' + encodeURIComponent(model);
  const tokens = config.createTokenSource(fetcher);

  async function request(action: string, body: object, signal: AbortSignal) {
    async function send(token: VertexToken) {
      signal.throwIfAborted();
      try {
        return await fetcher(modelUrl + action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token.value },
          body: JSON.stringify(body),
          signal,
          redirect: 'error',
        });
      } catch {
        signal.throwIfAborted();
        throw new VertexError('Vertex AI request failed');
      }
    }

    signal.throwIfAborted();
    let token = await tokens.get();
    let response = await send(token);
    if (response.status === 401) {
      void response.body?.cancel().catch(() => {});
      tokens.reject(token);
      signal.throwIfAborted();
      token = await tokens.get();
      response = await send(token);
      if (response.status === 401) tokens.reject(token);
    }
    if (!response.ok) throw await responseError(response);
    return response;
  }

  return {
    async status(signal: AbortSignal) {
      const response = await request(':countTokens', { contents: [{ role: 'user', parts: [{ text: 'ping' }] }] }, signal);
      await response.body?.cancel();
      return { provider: 'vertex', model };
    },
    complete: (body: object, signal: AbortSignal) => request(':streamGenerateContent?alt=sse', body, signal),
  };
}

export function vertexThinking(model: string) {
  switch (model) {
    case 'gemini-3-flash-preview':
    case 'gemini-3.1-flash-lite':
    case vertexDefaultModel:
    case 'gemini-3.5-flash':
    case 'gemini-3.6-flash':
      return { thinkingLevel: 'MINIMAL' };
    case 'gemini-3.1-pro-preview':
    case 'gemini-3.7-flash':
    case 'gemini-3.8-flash':
      return { thinkingLevel: 'LOW' };
    case 'gemini-2.5-flash':
    case 'gemini-2.5-flash-lite':
      return { thinkingBudget: 0 };
    case 'gemini-2.5-pro':
      return { thinkingBudget: 128 };
  }
}
