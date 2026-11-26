import { z } from 'zod';

const ids = z.array(z.string());
const character = z.enum(['yoon', 'seo', 'kang', 'moon', 'jung', 'lee']);
const source = z.enum(['witnessed', 'hearsay', 'inferred', 'broadcast', 'message']);

export const interrogationOutput = z.strictObject({
  speech: z.string(),
  poseState: z.enum(['neutral', 'defensive', 'evasive', 'nervous', 'angry', 'relieved', 'broken']),
  revealedFactIds: ids,
  detectedProbeIds: ids,
});

export const sceneOutput = z.strictObject({
  turns: z.array(z.strictObject({
    speaker: character,
    text: z.string(),
    viaPhone: z.boolean(),
  })),
  memories: z.array(z.strictObject({
    owner: character,
    afterTurn: z.number(),
    source,
    speaker: character,
    content: z.string(),
    quote: z.string().nullable(),
    confidence: z.number(),
    parentId: z.string().nullable(),
    topicIds: ids,
  })),
});

export type CompletionKind = 'interrogation' | 'scene';

function outputSchema(output: z.ZodType) {
  const { $schema, ...schema } = z.toJSONSchema(output, { target: 'draft-7' });
  return schema;
}

export const schemas = {
  interrogation: outputSchema(interrogationOutput),
  scene: outputSchema(sceneOutput),
};

export const promptParts = z.strictObject({
  system: z.string().min(1),
  data: z.string().min(1),
});

export type PromptParts = z.infer<typeof promptParts>;

export interface CompletionRequest {
  kind: CompletionKind;
  prompt: PromptParts;
  schema: Record<string, unknown>;
}

export const usageSchema = z.strictObject({
  inputTokens: z.int().nonnegative().optional(),
  outputTokens: z.int().nonnegative().optional(),
  estimatedCostUsd: z.number().nonnegative().optional(),
});

export type Usage = z.infer<typeof usageSchema>;

export interface Completion {
  text: string;
  usage?: Usage;
}

export interface CompletionAdapter {
  status(signal: AbortSignal): Promise<{ provider: string; model: string } | null>;
  complete(
    request: CompletionRequest,
    signal: AbortSignal,
    onDelta?: (text: string) => void,
    deadlineAt?: number,
  ): Promise<Completion>;
}

export const MAX_INTERROGATION_CHARS = 600;
export const MAX_SCENE_LINE_CHARS = 400;
export const MAX_SCENE_TURNS = 12;
export const MAX_COMPLETION_CHARS = 128 * 1024;

export function sceneTurnCount(count: number): number {
  return Number.isFinite(count) ? Math.min(MAX_SCENE_TURNS, Math.max(0, Math.trunc(count))) : 6;
}

export function capText(text: string, limit: number): string {
  return Array.from(text).slice(0, limit).join('');
}

export async function withDeadline<T>(
  timeoutMs: number,
  parent: AbortSignal | undefined,
  run: (signal: AbortSignal, deadlineAt: number) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort(parent?.reason);
  parent?.addEventListener('abort', cancel, { once: true });
  if (parent?.aborted) cancel();
  const deadlineAt = performance.now() + timeoutMs;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let rejectOnAbort: () => void = () => {};
  try {
    controller.signal.throwIfAborted();
    const aborted = new Promise<never>((_, reject) => {
      rejectOnAbort = () => reject(controller.signal.reason);
      controller.signal.addEventListener('abort', rejectOnAbort, { once: true });
    });
    return await Promise.race([aborted, run(controller.signal, deadlineAt)]);
  } finally {
    clearTimeout(timer);
    parent?.removeEventListener('abort', cancel);
    controller.signal.removeEventListener('abort', rejectOnAbort);
  }
}
