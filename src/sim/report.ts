import type { Report, Verdict } from '../contracts/sim';
import { answerKey, conductKey } from '../content/case/evidence';
import { cast } from '../content/case/night';
const pairs: Record<string, string[]> = {
  pouch: ['seoPhoto', 'table', 'stain', 'watch', 'jacket', 'manifest', 'box', 'original', 'caught', 'seo-account', 'kang-account', 'seo.pouch-on-table', 'kang.pushed-baek', 'kang.hid-pouch'],
  original: ['box'],
  caught: ['disturbed', 'cam2', 'jacket', 'original', 'kang-account', 'kang.pushed-baek', 'kang.hid-pouch'],
  disturbed: ['cam2', 'cam3'],
  cam2: ['cam3']
};
export function judge(r: Report, proof: Record<string, string[]>): Verdict {
  const [a, b] = r.evidence,
    first = Object.hasOwn(proof, a) ? proof[a]! : [],
    second = Object.hasOwn(proof, b) ? proof[b]! : [];
  const linked = a !== b && first.some(x => second.some(y => pairs[x]?.includes(y) || pairs[y]?.includes(x)));
  const part1 = linked && Object.entries(answerKey).every(([key, value]) => r.answers[key] === value);
  const part2 = cast.every(id => r.conduct[id] === conductKey[id]);
  return {
    part1,
    part2,
    ending: r.answers.culprit !== 'kang' ? 'misidentification' : part1 && part2 ? 'perfect' : 'insufficient'
  };
}
