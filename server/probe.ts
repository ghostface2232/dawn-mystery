import { createBrain } from '../src/llm';
import { providerModel } from '../src/llm/providers';
import { readServerConfig } from './config';
import { interrogationFixture, sceneFixture } from './fixtures';

const { provider, timeoutMs } = readServerConfig();
const brain = createBrain({ direct: provider, timeoutMs });
const interrogation = await brain.interrogate(interrogationFixture);
const scene = await brain.synthesizeScene(sceneFixture);

const { calls } = brain.metrics();
for (const [index, output] of [interrogation, scene].entries()) {
  const answered = output.origin === 'llm'
    ? { provider: provider.provider, model: providerModel(provider) }
    : { provider: 'scripted', model: null };
  console.log(JSON.stringify({ ...answered, ...calls[index], output }, null, 2));
}
if ([interrogation, scene].some(({ origin }) => origin === 'scripted')) process.exitCode = 1;
