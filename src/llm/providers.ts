import type { CompletionAdapter, CompletionRequest, Usage } from './protocol';
import { MAX_COMPLETION_CHARS } from './protocol';
import { readFrames } from './stream';

export type ProviderName = 'ollama' | 'openai' | 'anthropic' | 'gemini';

export interface ProviderConfig {
  provider: ProviderName;
  model?: string;
  baseUrl?: string;
  credential?: string;
  pricing?: { inputUsdPerMillion: number; outputUsdPerMillion: number };
}

const defaults = {
  ollama: { url: 'http://127.0.0.1:11434', model: 'gemma4:31b' },
  openai: {
    url: 'https://api.openai.com/v1', model: 'gpt-4o-mini',
    pricing: { inputUsdPerMillion: 0.15, outputUsdPerMillion: 0.60 },
  },
  anthropic: {
    url: 'https://api.anthropic.com/v1', model: 'claude-haiku-4-5',
    pricing: { inputUsdPerMillion: 1, outputUsdPerMillion: 5 },
  },
  gemini: {
    url: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash-lite',
    pricing: { inputUsdPerMillion: 0.10, outputUsdPerMillion: 0.40 },
  },
} satisfies Record<ProviderName, { url: string; model: string; pricing?: ProviderConfig['pricing'] }>;

interface Packet {
  text?: string;
  inputTokens?: number;
  outputTokens?: number;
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
  choices?: { delta?: { content?: string }; message?: { content?: string } }[];
  usage?: { prompt_tokens: number; completion_tokens: number };
}

function openai(model: string, credential?: string): Provider<OpenAIPacket> {
  return {
    modelPath: '/models/' + encodeURIComponent(model),
    path: '/chat/completions',
    headers: credential ? { Authorization: 'Bearer ' + credential } : {},
    body: (request, maxTokens) => ({
      model,
      messages: messages(request),
      stream: true,
      stream_options: { include_usage: true },
      max_completion_tokens: maxTokens,
      response_format: { type: 'json_schema', json_schema: { name: request.kind, strict: true, schema: request.schema } },
    }),
    decode: ({ choices, usage }) => ({
      text: choices?.[0]?.delta?.content ?? choices?.[0]?.message?.content,
      inputTokens: usage?.prompt_tokens,
      outputTokens: usage?.completion_tokens,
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

function anthropic(model: string, credential?: string): Provider<ClaudePacket> {
  return {
    modelPath: '/models/' + encodeURIComponent(model),
    path: '/messages',
    headers: { 'anthropic-version': '2023-06-01', ...(credential ? { 'x-api-key': credential } : {}) },
    body: ({ prompt, schema }, maxTokens) => ({
      model,
      system: prompt.system,
      messages: [{ role: 'user', content: prompt.data }],
      max_tokens: maxTokens,
      stream: true,
      output_config: { format: { type: 'json_schema', schema } },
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

function gemini(model: string, credential?: string): Provider<GeminiPacket> {
  const modelPath = '/models/' + encodeURIComponent(model.replace(/^models\//, ''));
  return {
    modelPath,
    path: modelPath + ':streamGenerateContent?alt=sse',
    headers: credential ? { 'x-goog-api-key': credential } : {},
    body: ({ prompt, schema }, maxTokens) => ({
      systemInstruction: { parts: [{ text: prompt.system }] },
      contents: [{ role: 'user', parts: [{ text: prompt.data }] }],
      generationConfig: { maxOutputTokens: maxTokens, responseMimeType: 'application/json', responseJsonSchema: schema },
    }),
    decode: ({ candidates, usageMetadata }) => ({
      text: candidates?.[0]?.content?.parts?.filter(({ thought }) => !thought).map(({ text }) => text).join(''),
      inputTokens: usageMetadata?.promptTokenCount,
      outputTokens: usageMetadata &&
        ((usageMetadata.candidatesTokenCount ?? 0) + (usageMetadata.thoughtsTokenCount ?? 0)),
    }),
  };
}

export function createProvider(config: ProviderConfig, fetcher: typeof fetch = fetch): CompletionAdapter {
  const { provider, credential } = config;
  const defaultConfig = defaults[provider];
  const model = config.model ?? defaultConfig.model;
  const baseUrl = (config.baseUrl ?? defaultConfig.url).replace(/\/+$/, '');
  const pricing = config.pricing ?? (
    model === defaultConfig.model && baseUrl === defaultConfig.url && 'pricing' in defaultConfig
      ? defaultConfig.pricing : undefined
  );
  const api = { ollama, openai, anthropic, gemini }[provider](model, credential);
  return {
    async status(signal) {
      const response = await fetcher(baseUrl + api.modelPath, { headers: api.headers, signal, redirect: 'error' });
      if (!response.ok) return null;
      if (api.installed) {
        if (!api.installed(await response.json())) return null;
      } else {
        await response.body?.cancel();
      }
      return { provider, model };
    },
    async complete(request, signal, onDelta) {
      const response = await fetcher(baseUrl + api.path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...api.headers },
        body: JSON.stringify(api.body(request, request.kind === 'scene' ? 8192 : 1024)),
        signal,
        redirect: 'error',
      });
      let text = '';
      const usage: Usage = {};
      for await (const packet of readFrames<OllamaPacket & OpenAIPacket & ClaudePacket & GeminiPacket & { error?: unknown }>(response)) {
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
      }
      if (usage.inputTokens !== undefined && usage.outputTokens !== undefined) {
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
