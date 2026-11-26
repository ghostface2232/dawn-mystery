import type { InterrogationRequest, SceneRequest } from '../../src/contracts/brain';
import { createBrain, ScriptedBrain } from '../../src/llm';
import { readFrames } from '../../src/llm/stream';
import type { startProxy } from './proxy';

export async function measure(
  proxy: Omit<Awaited<ReturnType<typeof startProxy>>, 'provider'> & { provider: string },
  request: InterrogationRequest | SceneRequest,
  trial: Record<string, unknown>,
  record: (row: object) => void,
  fixture = false,
) {
  const attempts: string[] = [];
  const drains: Promise<void>[] = [];
  const start = performance.now();
  let firstTokenMs: number | null = null;
  let firstSpeechMs: number | null = null;
  async function fixtureResponse() {
    const scripted = new ScriptedBrain();
    const { origin, ...content } = 'character' in request
      ? await scripted.interrogate(request)
      : await scripted.synthesizeScene(request);
    const frames = [{ type: 'delta', text: JSON.stringify(content) }, { type: 'done' }];
    return new Response(frames.map(frame => JSON.stringify(frame)).join('\n') + '\n');
  }
  const brain = proxy.provider === 'scripted' ? createBrain({ direct: { provider: 'scripted' } }) : createBrain({
    ...proxy, fetch: async (url, init) => {
      const response = fixture ? await fixtureResponse() : await fetch(url, init);
      const clone = response.clone();
      const attemptIndex = attempts.push('') - 1;
      drains.push((async () => {
        let text = '';
        try {
          for await (const frame of readFrames<{ type: string; text?: string }>(clone)) {
            if (frame.type === 'delta' && frame.text) {
              firstTokenMs ??= performance.now() - start;
              text += frame.text;
            }
          }
        } catch { /* HTTP and partial frames remain identifiable in the attempt log. */ }
        attempts[attemptIndex] = text || 'HTTP ' + response.status;
      })());
      return response;
    },
  });
  const reply = 'character' in request
    ? await brain.interrogate(request, { onSpeechDelta: () => { firstSpeechMs ??= performance.now() - start; } })
    : await brain.synthesizeScene(request);
  await Promise.all(drains);
  const [metrics] = brain.metrics().calls;
  record({ ...trial, model: proxy.model, request, reply, attempts, metrics, firstTokenMs, firstSpeechMs });
  return reply;
}
