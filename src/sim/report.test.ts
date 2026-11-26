import { expect, it } from 'vitest';
import { answerKey, conductKey } from '../content/case/evidence';
import { nextStage } from '../content/case/people';
import { judge } from './report';

const report = { answers: answerKey, conduct: conductKey, evidence: ['clip', 'photo'] as [string, string] };

it('requires verified contents for truck evidence and confession', () => {
  expect(judge(report, { clip: ['original'], photo: ['box'] }).ending).toBe('insufficient');
  expect(nextStage('kang', 1, ['original', 'manifest', 'box'], 0, false)).toBe(1);
});

it('judges conduct in one bundle', () => {
  const proof = { clip: ['caught'], photo: ['pouch'] };
  expect(judge({ ...report, conduct: { jung: conductKey.jung } }, proof))
    .toEqual(judge({ ...report, conduct: {} }, proof));
});
