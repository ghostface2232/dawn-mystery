import { expect, it } from 'vitest';
import { reportFields, objects } from './evidence';
import { gossipLines } from './gossip';
import { initialLedger } from './memories';
import { people, stage } from './people';
import type { CharacterId } from '../../contracts/brain';

it.each([
  ['kang', 'moon', '화물차나 짐칸', '화면 모서리'],
  ['moon', 'lee', '노출부터', '검은 틈'],
  ['kang', 'lee', '차 상태', '열쇠 하나'],
  ['kang', 'seo', '정산이 꼬입니다', '서명 얘기'],
  ['jung', 'yoon', '옮기진 않겠소', '옮기진 않으마'],
  ['lee', 'jung', '빈 컵은 제가 치워', '돌려드릴게요']
] as const)('%s with %s stays in character', (speaker, listener, publicDetail, slip) => {
  const lines = [false, true].flatMap(guarded => gossipLines(speaker, [speaker, listener], guarded)).join(' ');
  expect(lines).toContain(publicDetail);
  expect(lines).not.toContain(slip);
});

it.each(Object.keys(people) as CharacterId[])('%s can answer an unrelated question without mentioning shoes', id => {
  expect(people[id].answers.unknown).not.toMatch(/구두|신발|색깔/);
});

it('keeps private details out of early interview prompts', () => {
  expect(stage('moon', 0, 0).character.voice).not.toContain('프레임 모서리');
  expect(people.moon.answers.pouch).not.toContain('갈색');
  expect(people.lee.answers.video).not.toContain('카메라 구석');
  expect(people.seo.stages[1]!.answers.video).not.toContain('개인 단말');
  expect(people.seo.stages[1]!.deflections['서류 사본']).not.toContain('개인 단말');
  expect(people.seo.stages[0]!.deflections['연락']).toContain('연락 여부');
  expect(people.kang.stages[1]!.answers.band).not.toContain('언제 걸쳤는지');
  expect(people.kang.stages[1]!.answers.locker).toContain('누구나');
});

it('places the stiff-door conversation after discovery and the nap behind a curtain', () => {
  const memories = initialLedger('jung');
  expect(memories.find(memory => memory.content.includes('놀란 승객'))!.t).toBeGreaterThan(70);
  expect(memories.find(memory => memory.t === 35)!.content).toContain('커튼');
  expect(people.jung.answers.midnight).toContain('커튼');
});

it('keeps the physical details consistent across questions and exhibits', () => {
  expect(people.kang.stages[1]!.tense).toContain('평상복');
  expect(people.lee.answers.cctv).toContain('1층 카메라');
  expect(people.moon.stages[2]!.answers.patrol).toContain('촬영 시각');
  expect(initialLedger('yoon').find(memory => memory.t === 12)?.content).toContain('엔진');
  expect(objects.find(obj => obj.id === 'stain')?.description).toContain('먼저 스며든');
});

it('makes the sightline contradict the claimed sighting', () => {
  const claim = people.yoon.stages[1]!;
  for (const line of [claim.claims[1], claim.facts[0]?.text, claim.answers.door]) {
    expect(line).toMatch(/문틈.*백 대표.*쓰러져/);
  }
});

it.each(reportFields.filter(field => field.target !== 'evidence'))('$id offers plausible alternatives', field => {
  expect(new Set(field.options.map(option => option.label)).size).toBeGreaterThanOrEqual(5);
  expect(field.options.length).toBeLessThanOrEqual(6);
  if (field.character) expect(field.options.filter(option => option.id.startsWith('account-'))).toHaveLength(1);
});

it('asks whether items were removed or the scene was staged', () => {
  const prompts = Object.fromEntries(reportFields.map(field => [field.id, field.description]));
  expect(prompts.removed).toContain('있는지');
  expect(prompts.staging).toContain('여부');
  expect(prompts.motive).not.toContain('몸싸움');
});

it.each(Object.keys(people) as CharacterId[])('%s uses its current account throughout the final sheet', id => {
  const person = people[id];
  const last = person.stages.at(-1)!;
  const sheet = stage(id, person.stages.length - 1, 1).character;
  expect(sheet.claims).toEqual(last.claims);
  expect(sheet.deflections).toEqual(Object.entries(last.deflections).map(([subject, line]) => subject + ' — ' + line));
  if (person.stages.length > 1) {
    expect(sheet.publicStory).toContain(last.claims[0]);
    expect(sheet.voice).toContain(last.claims[0]);
    for (const previous of person.stages.slice(0, -1)) {
      for (const claim of previous.claims) expect(JSON.stringify(sheet)).not.toContain(claim);
    }
  }
});

it('has Kang own the fatal shove and distinguish it from intent in both moods', () => {
  for (const alert of [0, 2]) {
    const { character } = stage('kang', 2, alert);
    expect(character.claims.join(' ')).toMatch(/제가 밀었습니다.*죽일 생각은 없었습니다/);
    expect(character.mood).toMatch(/부인하지|인정/);
  }
});
