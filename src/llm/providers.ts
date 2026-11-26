import type { CompletionAdapter, CompletionRequest, Usage } from './protocol';
import { MAX_COMPLETION_CHARS } from './protocol';
import { readFrames } from './stream';
import { VertexError, vertexDefaultModel, vertexThinking, vertexTransport } from './vertex';
import type { VertexConfig } from './vertex';

export type ProviderName = 'ollama' | 'openai' | 'anthropic' | 'gemini' | 'openrouter' | 'vertex' | 'scripted';
export const openRouterDefaultModel = 'google/gemini-3.5-flash-lite';

export interface ProviderConfig {
  provider: ProviderName;
  model?: string;
  baseUrl?: string;
  credential?: string;
  pricing?: { inputUsdPerMillion: number; outputUsdPerMillion: number };
  attribution?: { referer?: string; title?: string };
  vertex?: VertexConfig;
}

const defaults = {
  ollama: { url: 'http://127.0.0.1:11434', model: 'gemma4:31b' },
  openai: {
    url: 'https://api.openai.com/v1', model: 'gpt-4o-mini',
    pricing: { inputUsdPerMillion: 0.15, outputUsdPerMillion: 0.60 },
  },
  openrouter: {
    url: 'https://openrouter.ai/api/v1', model: openRouterDefaultModel,
    pricing: { inputUsdPerMillion: 0.30, outputUsdPerMillion: 2.50 },
  },
  anthropic: {
    url: 'https://api.anthropic.com/v1', model: 'claude-haiku-5-5',
    pricing: { inputUsdPerMillion: 0.10, outputUsdPerMillion: 0.50 },
  },
  gemini: {
    url: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash-lite',
    pricing: { inputUsdPerMillion: 0.10, outputUsdPerMillion: 0.40 },
  },
  vertex: {
    url: 'https://aiplatform.googleapis.com/v1', model: vertexDefaultModel,
    pricing: { inputUsdPerMillion: 0.30, outputUsdPerMillion: 2.50 },
  },
} satisfies Record<Exclude<ProviderName, 'scripted'>, { url: string; model: string; pricing?: ProviderConfig['pricing'] }>;

export function providerModel(config: ProviderConfig): string | null {
  return config.provider === 'scripted' ? null : config.model ?? defaults[config.provider].model;
}

export class OpenRouterError extends Error {
  constructor(status?: number) {
    let detail = 'request failed';
    if (status === 401) detail = 'authentication failed. Check OPENROUTER_API_KEY';
    if (status === 402) detail = 'insufficient credits or spending limit reached';
    if (status === 429) detail = 'rate limit reached';
    if (status !== undefined && status >= 500 && status < 600) detail = 'service temporarily unavailable';
    super('OpenRouter' + (status === undefined ? '' : ' HTTP ' + status) + ': ' + detail);
  }
}

function retryDelay(value: string | null): number {
  if (!value) return Infinity;
  if (/^\d+$/.test(value)) return Number(value) * 1_000;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : Infinity;
}

async function openRouterResponse(
  send: () => Promise<Response>, signal: AbortSignal, deadlineAt = Infinity,
): Promise<Response> {
  async function request() {
    signal.throwIfAborted();
    try {
      return await send();
    } catch {
      signal.throwIfAborted();
      throw new OpenRouterError();
    }
  }
  let response = await request();
  const status = response.status;
  const delay = retryDelay(response.headers.get('Retry-After'));
  if ((status === 402 || status === 429 || (status >= 500 && status < 600)) &&
    delay < deadlineAt - performance.now() && delay <= 2_147_483_647) {
    void response.body?.cancel().catch(() => {});
    if (delay > 0) {
      await new Promise<void>((resolve) => {
        const finish = () => {
          clearTimeout(timer);
          signal.removeEventListener('abort', finish);
          resolve();
        };
        const timer = setTimeout(finish, delay);
        signal.addEventListener('abort', finish, { once: true });
        if (signal.aborted) finish();
      });
    }
    if (performance.now() >= deadlineAt) throw new OpenRouterError(status);
    response = await request();
  }
  if (response.ok) return response;
  void response.body?.cancel().catch(() => {});
  throw new OpenRouterError(response.status);
}

interface Packet {
  text?: string;
  inputTokens?: number;
  outputTokens?: number;
  costUsd?: number;
}

interface Provider<T> {
  modelPath: string;
  path: string;
  headers: Record<string, string>;
  body(request: CompletionRequest, maxTokens: number): object;
  decode(packet: T): Packet;
  installed?(payload: unknown): boolean;
}

function messages({ prompt }: CompletionRequest) {
  return [{ role: 'system', content: prompt.system }, { role: 'user', content: prompt.data }];
}

interface OllamaPacket {
  message?: { content?: string };
  prompt_eval_count?: number;
  eval_count?: number;
}

function ollama(model: string): Provider<OllamaPacket> {
  return {
    modelPath: '/api/tags',
    path: '/api/chat',
    headers: {},
    installed: (payload) => {
      const installed = (payload as { models?: { name?: string; model?: string }[] }).models ?? [];
      return installed.some((entry) => {
        const name = entry.model ?? entry.name;
        return name === model || name === model + ':latest';
      });
    },
    body: (request, maxTokens) => ({
      model, messages: messages(request), format: request.schema, stream: true, think: false,
      options: model === 'gemma4:31b' || model === 'g31:latest'
        ? { num_ctx: 4096, num_predict: request.kind === 'scene' ? 768 : 160 }
        : { num_predict: maxTokens },
    }),
    decode: (packet) => ({
      text: packet.message?.content, inputTokens: packet.prompt_eval_count, outputTokens: packet.eval_count,
    }),
  };
}

interface OpenAIPacket {
  choices?: { delta?: { content?: string }; message?: { content?: string }; finish_reason?: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
}

function openai(model: string, config: ProviderConfig): Provider<OpenAIPacket> {
  const { credential, attribution } = config;
  const routed = config.provider === 'openrouter';
  const [author, slug] = model.split('/');
  const effort = /^google\/gemini-3\b.*-flash\b/.test(model) ? 'minimal'
    : /^google\/gemini-[34]\b/.test(model) ? 'low' : undefined;
  return {
    modelPath: routed
      ? '/models/' + encodeURIComponent(author ?? '') + '/' + encodeURIComponent(slug ?? '') + '/endpoints'
      : '/models/' + encodeURIComponent(model),
    path: '/chat/completions',
    headers: {
      ...(credential ? { Authorization: 'Bearer ' + credential } : {}),
      ...(routed && attribution?.referer ? { 'HTTP-Referer': attribution.referer } : {}),
      ...(routed && attribution?.title ? { 'X-OpenRouter-Title': attribution.title } : {}),
    },
    body: (request, maxTokens) => ({
      model,
      messages: messages(request),
      stream: true,
      ...(routed ? { provider: { require_parameters: true } } : { stream_options: { include_usage: true } }),
      ...(routed && effort ? { reasoning: { effort, exclude: true } } : {}),
      max_completion_tokens: maxTokens,
      response_format: { type: 'json_schema', json_schema: { name: request.kind, strict: true, schema: request.schema } },
    }),
    decode: ({ choices, usage }) => ({
      text: choices?.[0]?.delta?.content ?? choices?.[0]?.message?.content,
      inputTokens: usage?.prompt_tokens,
      outputTokens: usage?.completion_tokens,
      costUsd: routed ? usage?.cost : undefined,
    }),
  };
}

interface ClaudeUsage {
  input_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  output_tokens?: number;
}

interface ClaudePacket {
  type?: string;
  content?: { type: string; text?: string }[];
  delta?: { type: string; text?: string };
  content_block?: { type: string; text?: string };
  message?: { usage?: ClaudeUsage };
  usage?: ClaudeUsage;
}

// Claude 4.6 and later take adaptive thinking with an effort level. Earlier models reject both.
const claudeAdaptiveThinking = /^claude-[a-z]+-(?:[5-9]|4-[6-9])\b/;
// Thinking is metered against max_tokens, so it needs room above the visible reply.
const claudeThinkingHeadroomTokens = 4096;

function anthropic(model: string, credential?: string): Provider<ClaudePacket> {
  const thinks = claudeAdaptiveThinking.test(model);
  return {
    modelPath: '/models/' + encodeURIComponent(model),
    path: '/messages',
    headers: { 'anthropic-version': '2023-06-01', ...(credential ? { 'x-api-key': credential } : {}) },
    body: ({ prompt, schema }, maxTokens) => ({
      model,
      system: prompt.system,
      messages: [{ role: 'user', content: prompt.data }],
      max_tokens: thinks ? maxTokens + claudeThinkingHeadroomTokens : maxTokens,
      stream: true,
      ...(thinks ? { thinking: { type: 'adaptive' } } : {}),
      output_config: { ...(thinks ? { effort: 'low' } : {}), format: { type: 'json_schema', schema } },
    }),
    decode: (packet) => {
      const usage = packet.message?.usage ?? packet.usage;
      const block = packet.delta ?? packet.content_block;
      return {
        text: block?.type === 'text_delta' || block?.type === 'text' ? block.text
          : packet.content?.filter(({ type }) => type === 'text').map(({ text }) => text).join(''),
        inputTokens: usage?.input_tokens === undefined ? undefined
          : usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0),
        outputTokens: usage?.output_tokens,
      };
    },
  };
}

interface GeminiPacket {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
}

function gemini(model: string, credential?: string, thinkingConfig?: ReturnType<typeof vertexThinking>): Provider<GeminiPacket> {
  const modelPath = '/models/' + encodeURIComponent(model.replace(/^models\//, ''));
  return {
    modelPath,
    path: modelPath + ':streamGenerateContent?alt=sse',
    headers: credential ? { 'x-goog-api-key': credential } : {},
    body: ({ prompt, schema }, maxTokens) => ({
      systemInstruction: { parts: [{ text: prompt.system }] },
      contents: [{ role: 'user', parts: [{ text: prompt.data }] }],
      generationConfig: {
        maxOutputTokens: maxTokens, responseMimeType: 'application/json', responseJsonSchema: schema,
        ...(thinkingConfig ? { thinkingConfig } : {}),
      },
    }),
    decode: ({ candidates, usageMetadata }) => ({
      text: candidates?.[0]?.content?.parts?.filter(({ thought }) => !thought).map(({ text }) => text).join(''),
      inputTokens: usageMetadata?.promptTokenCount,
      outputTokens: usageMetadata &&
        ((usageMetadata.candidatesTokenCount ?? 0) + (usageMetadata.thoughtsTokenCount ?? 0)),
    }),
  };
}

async function* providerFrames<T>(response: Response, vertex: boolean): AsyncGenerator<T> {
  try {
    yield* readFrames<T>(response);
  } catch (error) {
    if (vertex) throw new VertexError('Vertex AI stream could not be read');
    throw error;
  }
}

export function createProvider(config: ProviderConfig, fetcher: typeof fetch = fetch): CompletionAdapter {
  const { provider, credential } = config;
  if (provider === 'scripted') {
    return {
      async status() { return null; },
      async complete() { throw new Error('Scripted dialogue selected'); },
    };
  }
  const routed = provider === 'openrouter';
  const defaultConfig = defaults[provider];
  const model = config.model ?? defaultConfig.model;
  if (provider === 'vertex' && !config.vertex) throw new Error('Missing server configuration for Vertex AI');
  const vertex = provider === 'vertex' && config.vertex ? vertexTransport(config.vertex, model, fetcher) : undefined;
  const baseUrl = (routed || vertex ? defaultConfig.url : config.baseUrl ?? defaultConfig.url).replace(/\/+$/, '');
  const defaultPricing = vertex && config.vertex?.location !== 'global'
    ? { inputUsdPerMillion: 0.33, outputUsdPerMillion: 2.75 }
    : 'pricing' in defaultConfig ? defaultConfig.pricing : undefined;
  const pricing = config.pricing ?? (
    model === defaultConfig.model && baseUrl === defaultConfig.url ? defaultPricing : undefined
  );
  const api = provider === 'openai' || provider === 'openrouter'
    ? openai(model, config)
    : provider === 'vertex' ? gemini(model, undefined, vertexThinking(model))
      : { ollama, anthropic, gemini }[provider](model, credential);
  return {
    async status(signal) {
      if (vertex) return vertex.status(signal);
      const response = await fetcher(baseUrl + api.modelPath, { headers: api.headers, signal, redirect: 'error' })
        .catch((error: unknown) => {
          if (routed) return null;
          throw error;
        });
      if (!response) return null;
      if (response.ok && api.installed) {
        if (!api.installed(await response.json())) return null;
      } else {
        await response.body?.cancel();
      }
      return response.ok ? { provider, model } : null;
    },
    async complete(request, signal, onDelta, deadlineAt) {
      const body = api.body(request, request.kind === 'scene' ? 8192 : 1024);
      const send = () => fetcher(baseUrl + api.path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...api.headers },
        body: JSON.stringify(body),
        signal,
        redirect: 'error',
      });
      const response = vertex ? await vertex.complete(body, signal)
        : routed ? await openRouterResponse(send, signal, deadlineAt) : await send();
      let text = '';
      const usage: Usage = {};
      for await (const packet of providerFrames<OllamaPacket & OpenAIPacket & ClaudePacket & GeminiPacket & { error?: { code?: unknown } }>(response, !!vertex)) {
        if (routed && (packet.error || packet.choices?.[0]?.finish_reason === 'error')) {
          const code = packet.error?.code;
          throw new OpenRouterError(typeof code === 'number' && Number.isInteger(code) && code >= 400 && code < 600
            ? code : undefined);
        }
        if (packet.error || packet.type === 'error') throw new Error('Provider stream error');
        const decoded = api.decode(packet);
        if (typeof decoded.text === 'string' && decoded.text) {
          text += decoded.text;
          if (text.length > MAX_COMPLETION_CHARS) throw new Error('Completion too large');
          onDelta?.(decoded.text);
        }
        if (decoded.inputTokens !== undefined && Number.isSafeInteger(decoded.inputTokens) && decoded.inputTokens >= 0) {
          usage.inputTokens = decoded.inputTokens;
        }
        if (decoded.outputTokens !== undefined && Number.isSafeInteger(decoded.outputTokens) && decoded.outputTokens >= 0) {
          usage.outputTokens = decoded.outputTokens;
        }
        if (typeof decoded.costUsd === 'number' && Number.isFinite(decoded.costUsd) && decoded.costUsd >= 0) {
          usage.estimatedCostUsd = decoded.costUsd;
        }
      }
      if (usage.estimatedCostUsd === undefined && usage.inputTokens !== undefined && usage.outputTokens !== undefined) {
        if (provider === 'ollama') usage.estimatedCostUsd = 0;
        else if (pricing) {
          usage.estimatedCostUsd =
            (usage.inputTokens * pricing.inputUsdPerMillion + usage.outputTokens * pricing.outputUsdPerMillion) / 1e6;
        }
      }
      return { text, usage };
    },
  };
}
