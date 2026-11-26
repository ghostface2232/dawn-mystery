import { readFileSync } from 'node:fs';
import { summarize } from './score';

const [transcript, annotations] = process.argv.slice(2);
if (!transcript) throw new Error('Pass a transcript JSONL file and an optional review JSON file');
summarize(transcript, annotations ? JSON.parse(readFileSync(annotations, 'utf8')) : []);
console.log(transcript + '.summary.json');
