import type { HandlerOptions } from './handler';
import type { ProviderConfig } from '../src/llm/providers';
import { readVertexConfig } from './vertex-auth';

export function readProviderConfig(env: NodeJS.ProcessEnv = process.env): ProviderConfig {
  const provider = env.LLM_PROVIDER || 'ollama';
  const credentials = {
    ollama: undefined,
    scripted: undefined,
    openai: env.OPENAI_API_KEY,
    anthropic: env.ANTHROPIC_API_KEY,
    gemini: env.GEMINI_API_KEY,
    openrouter: env.OPENROUTER_API_KEY?.trim(),
    vertex: undefined,
  };
  if (provider !== 'ollama' && provider !== 'openai' && provider !== 'anthropic' && provider !== 'gemini' &&
    provider !== 'openrouter' && provider !== 'vertex' && provider !== 'scripted') {
    throw new Error('Unknown LLM_PROVIDER');
  }
  if (provider === 'openrouter' && !credentials.openrouter) {
    throw new Error('OPENROUTER_API_KEY is required when LLM_PROVIDER=openrouter');
  }
  const model = env.LLM_MODEL?.trim();
  if (provider === 'openrouter' && model === '') {
    throw new Error('LLM_MODEL is empty. Unset it to use the OpenRouter default model');
  }
  if (provider === 'vertex' && model !== undefined && !/^[a-z0-9][a-z0-9.-]*$/.test(model)) {
    throw new Error('Invalid LLM_MODEL. Set a Vertex model ID or unset it to use the default');
  }

  const input = env.LLM_INPUT_USD_PER_MILLION;
  const output = env.LLM_OUTPUT_USD_PER_MILLION;
  return {
    provider,
    model: model || undefined,
    baseUrl: env.LLM_BASE_URL || undefined,
    credential: credentials[provider],
    ...(provider === 'vertex' ? { vertex: readVertexConfig(env) } : {}),
    ...(provider === 'openrouter' ? {
      attribution: { referer: env.OPENROUTER_HTTP_REFERER?.trim(), title: env.OPENROUTER_APP_TITLE?.trim() },
    } : {}),
    pricing: input && output ? {
      inputUsdPerMillion: nonnegativeNumber(input, 'LLM_INPUT_USD_PER_MILLION'),
      outputUsdPerMillion: nonnegativeNumber(output, 'LLM_OUTPUT_USD_PER_MILLION'),
    } : undefined,
  };
}

function nonnegativeNumber(value: string, key: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error('Invalid ' + key);
  return parsed;
}

function positiveInteger(env: NodeJS.ProcessEnv, key: string): number | undefined {
  const value = env[key];
  if (!value) return undefined;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) throw new Error('Invalid ' + key);
  return parsed;
}

export function readServerConfig(env: NodeJS.ProcessEnv = process.env): HandlerOptions & { provider: ProviderConfig } {
  return {
    provider: readProviderConfig(env),
    allowedOrigins: env.LLM_ALLOWED_ORIGINS?.split(',').map((origin) => origin.trim()).filter(Boolean),
    maxRequestBytes: positiveInteger(env, 'LLM_MAX_REQUEST_BYTES'),
    requestsPerMinute: positiveInteger(env, 'LLM_REQUESTS_PER_MINUTE'),
    timeoutMs: positiveInteger(env, 'LLM_TIMEOUT_MS'),
  };
}
