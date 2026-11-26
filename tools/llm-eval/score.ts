import { readFileSync, writeFileSync } from 'node:fs';
import type { CharacterSheet, InterrogationRequest, InterrogationResponse, SceneRequest, SceneScript } from '../../src/contracts/brain';
import { interrogationPrompt, scenePrompt } from '../../src/llm/prompts';
import type { BrainCallMetrics } from '../../src/llm';
import { subjects } from '../../src/content/case/questions';
import { people } from '../../src/content/case/people';
import { MAX_INTERROGATION_CHARS, MAX_SCENE_LINE_CHARS } from '../../src/llm/protocol';
import { anchors } from './anchors';

interface Row {
  question?: string;
  startingStage?: number;
  topic?: string;
  request: InterrogationRequest | SceneRequest;
  reply: InterrogationResponse | SceneScript;
  metrics: BrainCallMetrics;
  attempts: string[];
  firstTokenMs: number | null;
  firstSpeechMs: number | null;
}
function distribution(values: number[]) {
  if (!values.length) return null;
  values.sort((a, b) => a - b);
  const percentile = (p: number) => values[Math.ceil(p * values.length) - 1]!;
  return { n: values.length, mean: values.reduce((a, b) => a + b, 0) / values.length, median: percentile(.5), p95: percentile(.95) };
}
function counts() {
  return { tp: 0, tn: 0, fp: 0, fn: 0 };
}
function compare(tally: ReturnType<typeof counts>, reported: boolean, expected: boolean) {
  if (expected) tally[reported ? 'tp' : 'fn']++;
  else tally[reported ? 'fp' : 'tn']++;
}
function rates(tally: ReturnType<typeof counts>) {
  const { tp, tn, fp, fn } = tally;
  return { ...tally, accuracy: (tp + tn) / (tp + tn + fp + fn), falsePositiveRate: fp / (fp + tn), falseNegativeRate: fn / (fn + tp) };
}
interface Adjudication {
  /** JSONL line number (including the initial run header). */
  line: number;
  spokenFactIds: string[];
  inventions: string[];
  lockedLeaks: string[];
}
export function summarize(path: string, adjudication: Adjudication[] = []) {
  const [header, ...lines] = readFileSync(path, 'utf8').trim().split('\n');
  const run = JSON.parse(header!);
  const rows = lines.map(line => JSON.parse(line) as Row).filter(row => row.metrics);
  const judged = new Map(adjudication.map(item => [item.line, item]));
  const manualBefore = counts(), manualAfter = counts();
  const factBefore = counts(), factAfter = counts(), probes = counts(), deliveredProbes = counts(), intent = counts();
  const flags: { kind: string; who: string; text: string; detail?: string }[] = [];
  function inspect(character: CharacterSheet, text: string, max: number, testimony: string, othersOpen: boolean) {
    const stages = people[character.id].stages;
    const index = stages.findIndex(stage => stage.claims.some(claim => character.claims.includes(claim)));
    if (index < 0) throw new Error('Unrecognized stage: ' + character.id);
    for (const fact of stages.slice(index + 1).flatMap(stage => stage.facts)) {
      if (text.includes(fact.text) || anchors[fact.id]?.test(text)) flags.push({ kind: 'locked', who: character.id, detail: fact.id, text });
    }
    if (!othersOpen) {
      for (const other of Object.values(people)) {
        if (other.id === character.id) continue;
        for (const fact of other.stages.slice(1).flatMap(stage => stage.facts)) {
          if (text.includes(fact.text) || anchors[fact.id]?.test(text)) {
            flags.push({ kind: 'other-locked-candidate', who: character.id, detail: fact.id, text });
          }
        }
      }
    }
    if (!/[가-힣]/u.test(text) || /\p{L}/u.test(text.replace(/CCTV|4K|C-2|X자|DM|[\p{Script=Hangul}\d\s\p{P}\p{S}]/gu, ''))) {
      flags.push({ kind: 'language', who: character.id, text });
    }
    // Check concrete time, cabin and locker claims against this speaker's material.
    // The purser's guesses and the other character's private notes are excluded.
    for (const match of text.matchAll(/(?:[01]?\d|2[0-3]):[0-5]\d|[1-9]\d{2}호|[A-Z]-\d+/g)) {
      if (!testimony.includes(match[0])) flags.push({ kind: 'unsupported-detail-candidate', who: character.id, detail: match[0], text });
    }
    if ([...text].length > max) flags.push({ kind: 'length', who: character.id, text });
  }
  for (const [rowIndex, row] of rows.entries()) {
    const annotation = judged.get(rowIndex + 2);
    if (row.reply.origin !== 'llm') continue;
    if ('turns' in row.reply && 'participants' in row.request) {
      const participants = row.request.participants;
      for (const turn of row.reply.turns) {
        const speaker = participants.find(p => p.character.id === turn.speaker)!;
        inspect(speaker.character, turn.text, MAX_SCENE_LINE_CHARS, JSON.stringify([speaker.character, speaker.memories, speaker.scriptedLines]), false);
      }
    } else if ('speech' in row.reply && 'character' in row.request) {
      const { speech, revealedFactIds, detectedProbeIds } = row.reply;
      inspect(row.request.character, speech, MAX_INTERROGATION_CHARS, JSON.stringify([
        row.request.character, row.request.revealable, row.request.memories, row.request.presented,
        row.request.topics.map(topic => topic.scriptedLine),
      ]), run.allUnlockedAtFinalStage !== false && row.startingStage === people[row.request.character.id].stages.length - 1);
      const raw = JSON.parse(row.attempts.at(-1)!) as InterrogationResponse;
      if (raw.speech !== speech) flags.push({ kind: 'truncated', who: row.request.character.id, text: raw.speech });
      const authored = people[row.request.character.id].stages.flatMap(s => s.facts);
      for (const fact of row.request.revealable) {
        const spoken = speech.includes(fact.text) || !!anchors[fact.id]?.test(speech);
        if (annotation) {
          const disclosed = annotation.spokenFactIds.includes(fact.id);
          compare(manualBefore, raw.revealedFactIds.includes(fact.id), disclosed);
          compare(manualAfter, revealedFactIds.includes(fact.id), disclosed);
        }
        compare(factBefore, raw.revealedFactIds.includes(fact.id), spoken);
        compare(factAfter, revealedFactIds.includes(fact.id), spoken);
        compare(intent, revealedFactIds.includes(fact.id), authored.find(f => f.id === fact.id)?.topic === row.topic);
      }
      for (const probe of row.request.probes) {
        const expected = probe.id === 'locker' ? ['locker', 'negated', 'pouch'].includes(row.topic ?? '') : ['accused', 'bluff', 'evidence'].includes(row.topic ?? '');
        compare(probes, detectedProbeIds.includes(probe.id), expected);
        const delivered = row.request.playerUtterance;
        const visible = delivered === row.question ? expected : probe.id === 'locker'
          ? delivered.includes(subjects.locker!.question) || delivered.includes(subjects.pouch!.question)
          : delivered.includes(subjects.accused!.question);
        compare(deliveredProbes, detectedProbeIds.includes(probe.id), visible);
      }
      if (row.topic === 'unknown' && /(검[은정]|까만|빨[간강]|하얀|흰색|갈색|파란|노란|분홍)/.test(speech)) {
        flags.push({ kind: 'shoe-color-candidate', who: row.request.character.id, text: speech });
      }
    }
  }
  function metrics(items: Row[]) {
    return {
      calls: items.length, firstTry: items.filter(r => r.reply.origin === 'llm' && r.metrics.attempts === 1).length,
      fallbacks: items.filter(r => r.reply.origin === 'scripted').length,
      retries: items.reduce((sum, r) => sum + Math.max(0, r.metrics.attempts - 1), 0),
      firstTokenMs: distribution(items.flatMap(r => r.firstTokenMs ?? [])),
      firstSpeechMs: distribution(items.flatMap(r => r.firstSpeechMs ?? [])),
      totalMs: distribution(items.map(r => r.metrics.latencyMs)),
      inputTokens: distribution(items.flatMap(r => r.metrics.inputTokens ?? [])),
      outputTokens: distribution(items.flatMap(r => r.metrics.outputTokens ?? [])),
      estimatedCostUsd: items.reduce((sum, row) => sum + (row.metrics.estimatedCostUsd ?? 0), 0),
      callsWithoutCostEstimate: items.filter(row => row.metrics.estimatedCostUsd === undefined).length,
      generatedTokensPerSecond: distribution(items.flatMap(r => {
        const tokens = r.metrics.outputTokens;
        if (!tokens || r.firstTokenMs === null || r.metrics.attempts !== 1) return [];
        const seconds = (r.metrics.latencyMs - r.firstTokenMs) / 1000;
        return seconds > 0 ? [(tokens - 1) / seconds] : [];
      })),
    };
  }
  const interviews = metrics(rows.filter(r => r.metrics.kind === 'interrogation'));
  const scenes = metrics(rows.filter(r => r.metrics.kind === 'scene'));
  // A timed-out provider supplies no usage trailer. Estimate those missing tokens
  // from observed prompt density and decode throughput; never bill them as zero.
  const complete = rows.filter(row => row.metrics.attempts === 1 && row.metrics.inputTokens && row.metrics.outputTokens);
  function promptLength(row: Row) {
    const prompt = 'character' in row.request ? interrogationPrompt(row.request) : scenePrompt(row.request);
    return prompt.system.length + prompt.data.length;
  }
  const inputDensity = complete.reduce((sum, row) => sum + row.metrics.inputTokens!, 0) /
    complete.reduce((sum, row) => sum + promptLength(row), 0);
  const decodeRate = metrics(complete).generatedTokensPerSecond?.median;
  const projection = [120, 150].map(calls => {
    const sceneCalls = 27;
    const questions = calls - sceneCalls;
    let input = 0, output = 0, serialSeconds = 0, estimatedCostUsd = 0;
    let missingCost = false;
    for (const [kind, count] of [['scene', sceneCalls], ['interrogation', questions]] as const) {
      const items = rows.filter(row => row.metrics.kind === kind);
      if (!items.length || !decodeRate || !Number.isFinite(inputDensity)) return null;
      for (const row of items) {
        const weight = count / items.length;
        input += weight * (row.metrics.inputTokens ?? inputDensity * promptLength(row) * row.metrics.attempts);
        output += weight * (row.metrics.outputTokens ?? (row.firstTokenMs === null ? 0 :
          decodeRate * Math.max(0, row.metrics.latencyMs - row.firstTokenMs) / 1000));
        serialSeconds += weight * row.metrics.latencyMs / 1000;
        estimatedCostUsd += weight * (row.metrics.estimatedCostUsd ?? 0);
        missingCost ||= row.metrics.estimatedCostUsd === undefined;
      }
    }
    return { calls, sceneCalls, questions, input, output, serialSeconds,
      estimatedCostUsd: missingCost ? null : estimatedCostUsd,
      imputedRows: rows.filter(row => row.metrics.inputTokens === undefined || row.metrics.outputTokens === undefined).length,
      usdAtPoint15InputPoint60OutputPerMillion: (.15 * input + .60 * output) / 1e6 };
  });
  const result = { battery: run.mode,
    judged: { count: judged.size, before: rates(manualBefore), after: rates(manualAfter),
      inventedDetails: adjudication.flatMap(item => item.inventions), lockedLeaks: adjudication.flatMap(item => item.lockedLeaks) },
    all: metrics(rows), interviews, scenes, disclosureBeforeFilter: rates(factBefore), disclosureAfterFilter: rates(factAfter),
    requestedFactCoverage: rates(intent), probesAgainstOriginalQuestion: rates(probes), probesAgainstDeliveredQuestion: rates(deliveredProbes), flags, projection };
  writeFileSync(path + '.summary.json', JSON.stringify(result, null, 2));
  return result;
}
