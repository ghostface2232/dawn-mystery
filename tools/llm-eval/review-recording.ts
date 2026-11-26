import { readFileSync } from 'node:fs';
import type { InterrogationRequest, InterrogationResponse } from '../../src/contracts/brain';
import { people } from '../../src/content/case/people';
import { createBrain } from '../../src/llm';

interface Interview {
  request: InterrogationRequest;
  question: string;
  topic: string;
  reply: InterrogationResponse;
  attempts: string[];
}

interface Annotation {
  line: number;
  spokenFactIds: string[];
}

const [transcript, reviews] = process.argv.slice(2);
if (!transcript || !reviews) throw new Error('Pass the transcript and its human review file');
const lines = readFileSync(transcript, 'utf8').trim().split('\n');
const annotations: Annotation[] = JSON.parse(readFileSync(reviews, 'utf8'));

function counts() {
  return { tp: 0, fp: 0, tn: 0, fn: 0 };
}

function score(count: ReturnType<typeof counts>, predicted: boolean, truth: boolean) {
  if (truth) count[predicted ? 'tp' : 'fn']++;
  else count[predicted ? 'fp' : 'tn']++;
}

const factsBefore = counts();
const factsAfter = counts();
const probesBefore = counts();
const probesAfter = counts();
const probesOnVerbatimInputs = counts();
for (const annotation of annotations) {
  const row: Interview = JSON.parse(lines[annotation.line - 1]!);
  if (!row.request.character || row.reply.origin !== 'llm') continue;
  const request = row.request;
  const verbatim = request.playerUtterance === row.question;
  request.playerUtterance = row.question;
  const authored = people[request.character.id].stages.flatMap(stage => stage.facts);
  for (const fact of request.revealable) {
    fact.anchors = authored.find(item => item.id === fact.id)?.anchors;
  }
  // Freeze the actual completion, including its missing tags. Never generate an oracle retry.
  const content = row.attempts.at(-1);
  const brain = createBrain({ fetch: async () => Response.json({ message: { content }, done: true }) });
  const replay = await brain.interrogate(request);
  if (replay.origin !== 'llm' || replay.speech !== row.reply.speech) throw new Error('Unexpected speech at line ' + annotation.line);
  for (const fact of request.revealable) {
    const spoken = annotation.spokenFactIds.includes(fact.id);
    score(factsBefore, row.reply.revealedFactIds.includes(fact.id), spoken);
    score(factsAfter, replay.revealedFactIds.includes(fact.id), spoken);
  }
  for (const probe of request.probes) {
    const positive = probe.id === 'locker'
      ? ['locker', 'negated', 'pouch'].includes(row.topic)
      : ['accused', 'bluff', 'evidence'].includes(row.topic);
    score(probesBefore, row.reply.detectedProbeIds.includes(probe.id), positive);
    if (verbatim) score(probesOnVerbatimInputs, replay.detectedProbeIds.includes(probe.id), positive);
    score(probesAfter, replay.detectedProbeIds.includes(probe.id), positive);
  }
}
console.log(JSON.stringify({ factsBefore, factsAfter, probesBefore, probesAfter, probesOnVerbatimInputs }, null, 2));
