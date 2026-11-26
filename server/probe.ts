import { createBrain } from '../src/llm';
import { readProviderConfig, readServerConfig } from './config';
import { interrogationFixture, sceneFixture } from './fixtures';

const brain = createBrain({ direct: readProviderConfig(), timeoutMs: readServerConfig().timeoutMs });
const interrogation = await brain.interrogate(interrogationFixture);
const scene = await brain.synthesizeScene(sceneFixture);

const { calls } = brain.metrics();
for (const [index, output] of [interrogation, scene].entries()) {
  console.log(JSON.stringify({ ...calls[index], output }, null, 2));
}
if ([interrogation, scene].some(({ origin }) => origin === 'scripted')) process.exitCode = 1;
