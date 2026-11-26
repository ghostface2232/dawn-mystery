import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { measure } from './measure';
import { startProxy } from './proxy';
import { summarize } from './score';

const [source, destination, ...indices] = process.argv.slice(2);
if (!source || !destination || !indices.length) throw new Error('Pass input, new output and JSONL line numbers');
const lines = readFileSync(source, 'utf8').trim().split('\n');
const selected = indices.map(value => {
  const line = Number(value);
  if (!Number.isSafeInteger(line) || line < 2 || line > lines.length) throw new Error('Unknown line: ' + value);
  return { line, row: JSON.parse(lines[line - 1]!) };
});
const proxy = await startProxy();
try {
  const status = await (await fetch(proxy.proxyUrl + '/status')).json();
  if (status.provider !== proxy.provider || status.model !== proxy.model) throw new Error('Configured provider or model unavailable');
  console.log('Dialogue provider %s, model %s', status.provider, status.model ?? '(authored dialogue)');
  writeFileSync(destination, JSON.stringify({ mode: 'replay', source, status }) + '\n', { flag: 'wx' });
  for (const { line, row } of selected) {
    const { who, startingStage, question, topic, keys } = row;
    await measure(proxy, row.request, { sourceLine: line, who, startingStage, question, topic, keys },
      result => appendFileSync(destination, JSON.stringify(result) + '\n'));
  }
  summarize(destination);
} finally {
  await proxy.close();
}
