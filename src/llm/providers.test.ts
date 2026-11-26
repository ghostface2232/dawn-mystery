import { describe, expect, it, vi } from 'vitest';
import { createProvider, openRouterDefaultModel } from './providers';
import type { ProviderConfig } from './providers';
import { schemas } from './protocol';
import type { CompletionRequest } from './protocol';

const request: CompletionRequest = {
  kind: 'interrogation', prompt: { system: 'rules', data: '{"playerUtterance":"hello"}' }, schema: schemas.interrogation,
};
const messages = [{ role: 'system', content: request.prompt.system }, { role: 'user', content: request.prompt.data }];
const config = { model: 'test/model', baseUrl: 'http://mock.invalid', credential: 'example' };
const signal = new AbortController().signal;
const pricing = { inputUsdPerMillion: 1, outputUsdPerMillion: 2 };

function ndjson(...frames: object[]) {
  return new Response(frames.map((frame) => JSON.stringify(frame) + '\n').join(''), {
    headers: { 'Content-Type': 'application/x-ndjson' },
  });
}

function sse(...frames: object[]) {
  const bytes = new TextEncoder().encode(frames.map((frame) =>
    ': OPENROUTER PROCESSING\r\n\r\nevent: message\r\ndata: ' + JSON.stringify(frame) + '\r\n\r\n').join('') +
    'data: [DONE]\r\n\r\n');
  return new Response(new ReadableStream({
    start(controller) {
      for (let offset = 0; offset < bytes.length; offset += 3) controller.enqueue(bytes.slice(offset, offset + 3));
      controller.close();
    },
  }), { headers: { 'Content-Type': 'text/event-stream' } });
}

async function complete(provider: ProviderConfig['provider'], response: Response, path: string) {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
  const adapter = createProvider({ provider, ...config, pricing }, fetcher);
  const onDelta = vi.fn();
  const completion = await adapter.complete(request, signal, onDelta);
  const [url, init] = fetcher.mock.calls[0]!;
  expect(url).toBe(config.baseUrl + path);
  expect(init).toMatchObject({ method: 'POST', signal, redirect: 'error' });
  expect(onDelta.mock.calls).toEqual([['안녕'], ['하세요']]);
  expect(completion).toEqual({
    text: '안녕하세요',
    usage: { inputTokens: 7, outputTokens: 3, estimatedCostUsd: provider === 'ollama' ? 0 : 13 / 1e6 },
  });
  return { body: JSON.parse(init!.body as string), headers: init!.headers };
}

describe('provider adapters', () => {
  it('uses Ollama chat format and reads final NDJSON usage', async () => {
    const { body } = await complete('ollama', ndjson(
      { message: { content: '안녕', thinking: 'private reasoning' } },
      { message: { content: '하세요' }, done: false },
      { done: true, prompt_eval_count: 7, eval_count: 3 },
    ), '/api/chat');
    expect(body).toEqual({
      model: config.model, messages, format: request.schema, stream: true, think: false, options: { num_predict: 1024 },
    });
  });

  it('uses OpenAI-compatible strict response format and streaming usage', async () => {
    const { headers, body } = await complete('openai', sse(
      { choices: [{ delta: { content: '안녕' } }], usage: null },
      { choices: [{ delta: { content: '하세요' } }] },
      { choices: [], usage: { prompt_tokens: 7, completion_tokens: 3 } },
    ), '/chat/completions');
    expect(headers).toMatchObject({ Authorization: 'Bearer example' });
    expect(body).toEqual({
      model: config.model,
      messages,
      stream: true,
      stream_options: { include_usage: true },
      max_completion_tokens: 1024,
      response_format: { type: 'json_schema', json_schema: { name: 'interrogation', strict: true, schema: request.schema } },
    });
  });

  it('uses Anthropic output_config and combines cumulative usage from the stream', async () => {
    const { headers, body } = await complete('anthropic', sse(
      { type: 'message_start', message: { usage: { input_tokens: 4, cache_read_input_tokens: 3, output_tokens: 1 } } },
      { type: 'content_block_start', content_block: { type: 'text', text: '안녕' } },
      { type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'private reasoning' } },
      { type: 'content_block_delta', delta: { type: 'text_delta', text: '하세요' } },
      { type: 'message_delta', usage: { output_tokens: 3 } },
    ), '/messages');
    expect(headers).toMatchObject({ 'x-api-key': 'example', 'anthropic-version': '2023-06-01' });
    expect(body).toEqual({
      model: config.model,
      system: request.prompt.system,
      messages: [messages[1]],
      max_tokens: 1024,
      stream: true,
      output_config: { format: { type: 'json_schema', schema: request.schema } },
    });
  });

  it('asks current Claude models for adaptive thinking at low effort with room to think', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(sse({ type: 'message_delta', usage: { output_tokens: 1 } }));
    const adapter = createProvider({ provider: 'anthropic', credential: 'example' }, fetcher);
    await adapter.complete(request, signal, vi.fn());
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(JSON.parse(init!.body as string)).toMatchObject({
      model: 'claude-haiku-5-5',
      max_tokens: 1024 + 4096,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'low', format: { type: 'json_schema', schema: request.schema } },
    });
  });

  it('uses Gemini SSE with JSON schema and includes thinking in metered output', async () => {
    const { headers, body } = await complete('gemini', sse(
      { candidates: [{ content: { parts: [{ text: 'private reasoning', thought: true }, { text: '안녕' }] } }] },
      { candidates: [{ content: { parts: [{ text: '하세요' }] } }] },
      { usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 2, thoughtsTokenCount: 1 } },
    ), '/models/test%2Fmodel:streamGenerateContent?alt=sse');
    expect(headers).toMatchObject({ 'x-goog-api-key': 'example' });
    expect(body).toEqual({
      systemInstruction: { parts: [{ text: request.prompt.system }] },
      contents: [{ role: 'user', parts: [{ text: request.prompt.data }] }],
      generationConfig: { maxOutputTokens: 1024, responseMimeType: 'application/json', responseJsonSchema: request.schema },
    });
  });

  it('uses the configured Ollama model only when installed', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ models: [{ name: 'gemma:latest' }] }))
      .mockResolvedValueOnce(Response.json({ models: [{ name: 'other:latest' }] }));
    const adapter = createProvider({ provider: 'ollama', model: 'gemma' }, fetcher);
    await expect(adapter.status(signal)).resolves.toEqual({ provider: 'ollama', model: 'gemma' });
    await expect(adapter.status(signal)).resolves.toBeNull();
    expect(fetcher.mock.calls[0]![0]).toBe('http://127.0.0.1:11434/api/tags');
  });

  it('estimates the default cloud price and leaves custom prices unset without configured rates', async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json({
      choices: [{ message: { content: '안녕하세요' } }],
      usage: { prompt_tokens: 1_000, completion_tokens: 500 },
    }));
    const standard = createProvider({ provider: 'openai' }, fetcher);
    await expect(standard.complete(request, signal)).resolves.toMatchObject({
      usage: { estimatedCostUsd: expect.closeTo(0.00045, 8) },
    });
    const custom = createProvider({ provider: 'openai', baseUrl: config.baseUrl }, fetcher);
    await expect(custom.complete(request, signal)).resolves.toEqual({
      text: '안녕하세요', usage: { inputTokens: 1_000, outputTokens: 500 },
    });
  });
});

describe('OpenRouter', () => {
  const openRouter = { provider: 'openrouter', credential: 'mock-credential' } as const;
  const completionUrl = 'https://openrouter.ai/api/v1/chat/completions';

  it('uses the published endpoint and schema-capable routing and reads the final split SSE usage', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(sse(
      { choices: [{ delta: { content: '안녕', reasoning: 'private reasoning' } }], usage: null },
      { choices: [{ delta: { content: '하세요' }, finish_reason: 'stop' }] },
      { choices: [{ delta: { content: '', role: 'assistant' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 7, completion_tokens: 3, total_tokens: 10, cost: 0.00002,
        completion_tokens_details: { reasoning_tokens: 2 }, cost_details: { upstream_inference_cost: 0.00001 } } },
    ));
    const onDelta = vi.fn();
    await expect(createProvider(openRouter, fetcher).complete(request, signal, onDelta)).resolves.toEqual({
      text: '안녕하세요', usage: { inputTokens: 7, outputTokens: 3, estimatedCostUsd: 0.00002 },
    });
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe(completionUrl);
    expect(init?.headers).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer mock-credential' });
    expect(JSON.parse(init!.body as string)).toEqual({
      model: openRouterDefaultModel,
      messages,
      max_completion_tokens: 1024,
      stream: true,
      provider: { require_parameters: true },
      reasoning: { effort: 'minimal', exclude: true },
      response_format: { type: 'json_schema', json_schema: { name: request.kind, strict: true, schema: request.schema } },
    });
    expect(onDelta.mock.calls).toEqual([['안녕'], ['하세요']]);
  });

  it('uses the configured model and attribution and estimates missing cost at configured rates', async () => {
    const model = 'google/gemini-3.8-flash';
    const attribution = { referer: 'https://game.invalid', title: 'Test game' };
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ data: { id: model } }))
      .mockResolvedValueOnce(Response.json({
        choices: [{ message: { content: '안녕하세요' } }],
        usage: { prompt_tokens: 7, completion_tokens: 3 },
      }))
      .mockResolvedValueOnce(Response.json({ usage: { cost: 0 } }));
    const adapter = createProvider({ ...openRouter, model, pricing, attribution, baseUrl: 'https://other.invalid' }, fetcher);
    await expect(adapter.status(signal)).resolves.toEqual({ provider: 'openrouter', model });
    expect(fetcher.mock.calls[0]?.[0]).toBe('https://openrouter.ai/api/v1/models/' + model + '/endpoints');
    await expect(adapter.complete(request, signal)).resolves.toMatchObject({ usage: { estimatedCostUsd: 13 / 1e6 } });
    await expect(adapter.complete(request, signal)).resolves.toMatchObject({ usage: { estimatedCostUsd: 0 } });
    const [url, init] = fetcher.mock.calls[1]!;
    expect(url).toBe(completionUrl);
    expect(init?.headers).toMatchObject({ 'HTTP-Referer': attribution.referer, 'X-OpenRouter-Title': attribution.title });
    expect(JSON.parse(init!.body as string).model).toBe(model);
  });

  it('reports a documented mid-stream error and never retries after streaming starts', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(sse(
      { choices: [{ delta: { content: '안녕' } }] },
      { error: { code: 502, message: 'Upstream detail with mock-credential' },
        choices: [{ index: 0, delta: { content: '' }, finish_reason: 'error' }] },
    ));
    const onDelta = vi.fn();
    await expect(createProvider(openRouter, fetcher).complete(request, signal, onDelta))
      .rejects.toThrow(/^OpenRouter HTTP 502: service temporarily unavailable$/);
    expect(onDelta).toHaveBeenCalledExactlyOnceWith('안녕');
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('honors Retry-After once using the same signal and request', async () => {
    vi.useFakeTimers();
    try {
      const fetcher = vi.fn<typeof fetch>()
        .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '1' } }))
        .mockResolvedValueOnce(new Response(null, { status: 503, headers: { 'Retry-After': '1' } }));
      const pending = createProvider(openRouter, fetcher).complete(request, signal, undefined, performance.now() + 4000);
      const result = expect(pending).rejects.toThrow(/^OpenRouter HTTP 503: service temporarily unavailable$/);
      await vi.advanceTimersByTimeAsync(999);
      expect(fetcher).toHaveBeenCalledOnce();
      await vi.advanceTimersByTimeAsync(1);
      await result;
      expect(fetcher.mock.calls).toHaveLength(2);
      expect(fetcher.mock.calls[0]).toEqual(fetcher.mock.calls[1]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('fails promptly when the retry delay exceeds the remaining deadline', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, {
      status: 503, headers: { 'Retry-After': '60' },
    }));
    await expect(createProvider(openRouter, fetcher).complete(request, signal, undefined, performance.now() + 100))
      .rejects.toThrow(/^OpenRouter HTTP 503: service temporarily unavailable$/);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('honors an HTTP-date hint and cancels the wait when the caller disconnects', async () => {
    vi.useFakeTimers();
    try {
      const controller = new AbortController();
      const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, {
        status: 503, headers: { 'Retry-After': new Date(Date.now() + 2000).toUTCString() },
      }));
      const pending = createProvider(openRouter, fetcher).complete(request, controller.signal);
      const result = expect(pending).rejects.toMatchObject({ name: 'AbortError' });
      await vi.advanceTimersByTimeAsync(500);
      controller.abort();
      await result;
      await vi.runAllTimersAsync();
      expect(fetcher).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
