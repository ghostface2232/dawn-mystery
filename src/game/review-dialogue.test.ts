import { expect, it } from 'vitest';
import { stage } from '../content/case/people';
import type { CharacterId } from '../contracts/brain';
import { ScriptedBrain } from '../llm/scripted';

const questions: [CharacterId, number, string, string][] = [
  ['seo', 0, '00:15에 찍은 사진을 보여 주실 수 있습니까?', '확인하신 자료'],
  ['seo', 0, '00:15 사진', '확인하신 자료'],
  ['seo', 1, '00:15 사진에 대해 말씀해 주시겠습니까?', '제 앞에 놓아'],
  ['seo', 1, '00:15 사진', '제 앞에 놓아'],
  ['seo', 2, '00:15 사진을 보여 주실 수 있습니까?', '원본 사진'],
  ['yoon', 0, '301호에 들어갔습니까?', '301호 근처엔'],
  ['yoon', 1, '직접 그 문을 밀었습니까?', '문틈으로'],
  ['yoon', 1, '301호 문틈', '문틈으로'],
  ['moon', 0, '선미 제한선을 넘었어요?', '촬영 위치'],
  ['moon', 1, '편집 안 한 원본을 볼 수 있습니까?', '홍보팀'],
  ['moon', 1, '영상 원본', '홍보팀'],
  ['moon', 1, '잘라 낸 현장음도 들려주시겠습니까?', '홍보팀'],
  ['lee', 0, '00:30 순찰 태그는 왜 빠졌습니까?', '리더기'],
  ['lee', 0, '단말기에 왜 안 찍혔습니까?', '리더기'],
  ['lee', 0, '00:30 순찰 태그', '리더기'],
  ['kang', 0, '구형 카메라 영상에 나온 점퍼가 기사님 겁니까?', '점퍼 무늬'],
  ['kang', 0, '구형 카메라 영상', '점퍼 무늬'],
  ['kang', 1, 'C-2 조끼함에 손댔습니까?', '조끼함'],
  ['jung', 0, '계단참에서 누구에게 손을 흔드셨습니까?', '이준이'],
  ['jung', 0, '계단참 손짓', '이준이'],
  ['jung', 0, '301호 문이 끝까지 닫힙니까?', '도어클로저'],
];

it.each(questions)('%s stage %i answers %s on topic', async (id, level, question, reply) => {
  const speech = await new ScriptedBrain().interrogate({
    ...stage(id, level, 0, question),
    playerUtterance: question,
    now: 100,
    place: '',
    memories: [],
    history: [],
    presented: [],
    probes: [],
    commonRules: [],
  });
  expect(speech.speech).toContain(reply);
  if (id === 'seo' && level < 2) {
    expect(speech.revealedFactIds).toEqual([]);
    expect(speech.speech).not.toMatch(/이면계약서|소주병|휴대폰|파우치/);
  }
});
