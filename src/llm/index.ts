import { z } from 'zod';
import type {
  BrainCallOptions, BrainStatus, DialogueBrain, InterrogationRequest, InterrogationResponse, SceneRequest, SceneScript,
} from '../contracts/brain';
import {
  capText, interrogationOutput, MAX_COMPLETION_CHARS, MAX_INTERROGATION_CHARS, MAX_SCENE_LINE_CHARS,
  sceneOutput, sceneTurnCount, schemas, usageSchema, withDeadline,
} from './protocol';
import type { CompletionAdapter, CompletionRequest, Usage } from './protocol';
import { interrogationPrompt, scenePrompt } from './prompts';
import { createProvider } from './providers';
import type { ProviderConfig } from './providers';
import { ScriptedBrain, scriptedStatus } from './scripted';
import { groundedTurns } from './scene-grounding';
import { readFrames, speechParser } from './stream';

export { ScriptedBrain };
export type { ProviderConfig };

export interface BrainConfig {
  /** Base URL for the browser proxy, or an explicit proxy from Node. */
  proxyUrl?: string;
  /** Direct provider configuration, used only in Node. */
  direct?: ProviderConfig;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

export interface BrainCallMetrics extends Usage {
  kind: CompletionRequest['kind'];
  origin: 'llm' | 'scripted';
  latencyMs: number;
  attempts: number;
}

export interface BrainSessionMetrics {
  calls: BrainCallMetrics[];
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  callsWithoutCostEstimate: number;
}

export interface MeasuredBrain extends DialogueBrain {
  metrics(): BrainSessionMetrics;
}

const llmStatus = z.object({ mode: z.literal('llm'), provider: z.string(), model: z.string() });
const proxyFrame = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('delta'), text: z.string() }),
  z.strictObject({ type: z.literal('done'), usage: usageSchema.optional() }),
  z.strictObject({ type: z.literal('error'), error: z.string().optional() }),
]);

function proxy(baseUrl: string, fetcher: typeof fetch): CompletionAdapter {
  const base = baseUrl.replace(/\/+$/, '');
  return {
    async status(signal) {
      const response = await fetcher(base + '/status', { signal, credentials: 'include' });
      if (!response.ok) return null;
      return llmStatus.safeParse(await response.json()).data ?? null;
    },
    async complete(request, signal, onDelta) {
      const response = await fetcher(base + '/complete', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        signal,
      });
      let text = '';
      for await (const frame of readFrames<unknown>(response)) {
        const packet = proxyFrame.parse(frame);
        if (packet.type === 'error') throw new Error(packet.error ?? 'Incomplete proxy response');
        if (packet.type === 'done') return { text, usage: packet.usage };
        text += packet.text;
        if (text.length > MAX_COMPLETION_CHARS) throw new Error('Completion too large');
        onDelta?.(packet.text);
      }
      throw new Error('Incomplete proxy response');
    },
  };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function allowedIds(ids: string[], allowed: { id: string }[]): string[] {
  const allowedIds = new Set(allowed.map(({ id }) => id));
  return [...new Set(ids.filter((id) => allowedIds.has(id)))];
}

function carriesAnchors(speech: string, anchors?: string[][]) {
  if (!anchors?.length) return false;
  const normalized = speech.normalize('NFKC').replace(/\s+/gu, '').toLowerCase();
  // An overlapping phrase in a quotation, denial or question is insufficient.
  if (/[“”"'‘’?]|아니|아닙|않|거짓|없|안했|안갔|안나|못했|다는말|다고들|다고요|라던|모릅|모르/.test(normalized)) return false;
  return normalized.split(/[.!…]/u).some(sentence =>
    anchors.every(group => group.some(anchor => sentence.includes(anchor.toLowerCase()))));
}

// The complete authored words, spoken as the character's own statement rather than quoted or disowned.
function statesAuthored(speech: string, authored: string) {
  const text = authored.trim();
  const start = text ? speech.indexOf(text) : -1;
  if (start < 0) return false;
  const before = speech.slice(0, start).trimEnd();
  const after = speech.slice(start + text.length).trimStart();
  return !/[“"'‘]$/u.test(before) && !/^(?:[”"'’]|이?라[는고던]|다는|는\s*말)/u.test(after);
}

function validateInterrogation(text: string, request: InterrogationRequest, retryAvailable: boolean): InterrogationResponse | undefined {
  const parsed = interrogationOutput.safeParse(parseJson(text));
  if (!parsed.success || !parsed.data.speech.trim()) return;
  const speech = capText(parsed.data.speech, MAX_INTERROGATION_CHARS);
  const disclosed = request.revealable.filter(fact =>
    statesAuthored(speech, fact.text) ||
    request.topics.some(topic => topic.revealsFactIds.includes(fact.id) && statesAuthored(speech, topic.scriptedLine)) ||
    carriesAnchors(speech, fact.anchors)
  );
  const tagged = allowedIds(parsed.data.revealedFactIds, request.revealable);
  const revealedFactIds = allowedIds(tagged, disclosed);
  if (retryAvailable && tagged.length !== revealedFactIds.length) return;
  return {
    ...parsed.data,
    speech,
    revealedFactIds,
    detectedProbeIds: allowedIds(parsed.data.detectedProbeIds, request.probes),
    origin: 'llm',
  };
}

function validateScene(text: string, request: SceneRequest): SceneScript | undefined {
  const parsed = sceneOutput.safeParse(parseJson(text));
  if (!parsed.success) return;
  const { turns, memories } = parsed.data;
  const limit = sceneTurnCount(request.turnCount);
  if (turns.length > limit || (limit > 0 && !turns.length)) return;
  const participants = new Map(request.participants.map((participant) => [participant.character.id, participant]));
  const topics = new Set(request.participants.flatMap(({ memories }) => memories.flatMap(({ topicIds }) => topicIds)));
  if (turns.some(({ speaker, text }) => !participants.has(speaker) || !text.trim())) return;
  if (!groundedTurns(turns, request)) return;
  for (const memory of memories) {
    const speaker = participants.get(memory.speaker);
    if (!speaker || !participants.has(memory.owner) ||
      !Number.isInteger(memory.afterTurn) || memory.afterTurn < 0 || memory.afterTurn >= turns.length ||
      memory.confidence < 0 || memory.confidence > 1 ||
      (memory.parentId !== null && !speaker.memories.some(({ id }) => id === memory.parentId))) return;
  }
  return {
    turns: turns.map((turn) => ({ ...turn, text: capText(turn.text, MAX_SCENE_LINE_CHARS) })),
    memories: memories.map((memory) => ({
      ...memory,
      topicIds: [...new Set(memory.topicIds.filter((id) => topics.has(id)))],
    })),
    origin: 'llm',
  };
}

export function createBrain(config: BrainConfig = {}): MeasuredBrain {
  const fetcher = config.fetch ?? fetch;
  const adapter = typeof window !== 'undefined' || config.proxyUrl !== undefined
    ? proxy(config.proxyUrl ?? '/api/llm', fetcher)
    : createProvider(config.direct ?? { provider: 'ollama' }, fetcher);
  // Let the proxy enforce the provider deadline, including local CPU offload.
  const localOrProxy = typeof window !== 'undefined' || config.proxyUrl !== undefined ||
    !config.direct || config.direct.provider === 'ollama';
  const timeout = config.timeoutMs ?? (localOrProxy ? 185_000 : 15_000);
  const scripted = new ScriptedBrain();
  const calls: BrainCallMetrics[] = [];

  async function run<T extends InterrogationResponse | SceneScript>(
    kind: CompletionRequest['kind'],
    makePrompt: () => CompletionRequest['prompt'],
    validate: (text: string, retryAvailable: boolean) => T | undefined,
    fallback: () => Promise<T>,
    options?: BrainCallOptions,
  ): Promise<T> {
    const started = performance.now();
    const metric: BrainCallMetrics = { kind, origin: 'scripted', latencyMs: 0, attempts: 0 };
    let emittedSpeech = false;
    function retract() {
      if (!emittedSpeech || !options?.onSpeechReset) return;
      try {
        options.onSpeechReset();
        emittedSpeech = false;
      } catch {
        // Keep suppressing further deltas if the consumer could not reset.
      }
    }
    try {
      const result = await withDeadline(timeout, options?.signal, async (signal, deadlineAt) => {
        const request = { kind, prompt: makePrompt(), schema: schemas[kind] };
        for (let attempt = 0; attempt < 2; attempt++) {
          metric.attempts++;
          const onDelta = kind === 'interrogation' && options?.onSpeechDelta && !emittedSpeech
            ? speechParser((delta) => {
              if (signal.aborted) return;
              emittedSpeech = true;
              try {
                options.onSpeechDelta?.(delta);
              } catch {
                // UI callbacks do not control whether the model result succeeds.
              }
            })
            : undefined;
          const completion = await adapter.complete(request, signal, onDelta, deadlineAt);
          signal.throwIfAborted();
          if (completion.usage) {
            for (const key of ['inputTokens', 'outputTokens', 'estimatedCostUsd'] as const) {
              const value = completion.usage[key];
              if (value !== undefined) metric[key] = (metric[key] ?? 0) + value;
            }
          }
          const validated = validate(completion.text, attempt === 0);
          if (validated) return validated;
          retract();
          request.prompt.system += kind === 'interrogation'
            ? '\nCorrect the response. Return valid JSON and tag only authorized facts explicitly asserted in the displayed speech. Omit unsupported IDs.'
            : '\nCorrect the scene. Draw each concrete detail and its timing from one account belonging to the speaker.';
        }
      });
      if (result) {
        metric.origin = result.origin;
        return result;
      }
    } catch {
      retract();
      // Transport, cancellation, and timeouts all use the same authored fallback.
    } finally {
      metric.latencyMs = performance.now() - started;
      calls.push(metric);
    }
    return fallback();
  }

  return {
    async status(): Promise<BrainStatus> {
      try {
        const result = await withDeadline(Math.min(timeout, 15_000), undefined, (signal) => adapter.status(signal));
        if (result) return { ...result, mode: 'llm' };
      } catch {
        // Status remains available when the provider is down.
      }
      return { ...scriptedStatus };
    },
    interrogate: (request, options) => run('interrogation', () => interrogationPrompt(request),
      (text, retryAvailable) => validateInterrogation(text, request, retryAvailable), () => scripted.interrogate(request), options),
    synthesizeScene: (request, options) => run('scene', () => scenePrompt(request),
      (text) => validateScene(text, request), () => scripted.synthesizeScene(request), options),
    metrics() {
      const totals: BrainSessionMetrics = {
        calls: [], latencyMs: 0, inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0, callsWithoutCostEstimate: 0,
      };
      for (const call of calls) {
        totals.calls.push({ ...call });
        totals.latencyMs += call.latencyMs;
        totals.inputTokens += call.inputTokens ?? 0;
        totals.outputTokens += call.outputTokens ?? 0;
        totals.estimatedCostUsd += call.estimatedCostUsd ?? 0;
        if (call.estimatedCostUsd === undefined) totals.callsWithoutCostEstimate++;
      }
      return totals;
    },
  };
}
