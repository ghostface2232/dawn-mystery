import type { CharacterSheet, InterrogationRequest, MemoryEntry, SceneRequest } from '../src/contracts/brain';

const character: CharacterSheet = {
  id: 'yoon',
  name: '윤 선원',
  age: 40,
  role: '선원',
  voice: '짧게 존댓말로 대답한다.',
  publicStory: '저는 갑판을 정리했어요.',
  claims: ['휴게실의 불이 켜져 있었어요.'],
  deflections: [],
  mood: '차분하다',
};
const memory: MemoryEntry = {
  id: 'lamp',
  t: 90,
  source: 'witnessed',
  speaker: null,
  content: '휴게실의 불이 켜져 있었다.',
  quote: null,
  confidence: 0.8,
  parentId: null,
  topicIds: ['lounge'],
};

const commonRules = ['못 본 것은 지어내지 말고 못 봤다고 답하세요.'];

export const interrogationFixture: InterrogationRequest = {
  character,
  now: 100,
  place: '복도',
  memories: [memory],
  history: [],
  playerUtterance: '휴게실에서 뭘 보셨어요?',
  presented: [],
  revealable: [{ id: 'lamp', text: memory.content }],
  probes: [{ id: 'lounge', description: '휴게실에서 본 것을 묻는다.' }],
  topics: [
    { id: 'idle', keywords: [], scriptedLine: '잘 모르겠어요.', poseState: 'neutral', revealsFactIds: [] },
    { id: 'lounge', keywords: ['휴게실'], scriptedLine: '휴게실 불이 켜져 있었어요.', poseState: 'neutral', revealsFactIds: ['lamp'] },
  ],
  commonRules,
};

export const sceneFixture: SceneRequest = {
  now: 101,
  place: '복도',
  participants: [{
    character,
    memories: [memory],
    inclinedToShare: ['lamp'],
    scriptedLines: ['휴게실 불이 켜져 있었어요.', '방금 봤어요.'],
  }, {
    character: { ...character, id: 'seo', name: '서 선원', voice: '공손한 말투로 되묻는다.', claims: [] },
    memories: [],
    inclinedToShare: [],
    scriptedLines: ['언제 보셨어요?', '그렇군요.'],
  }],
  turnCount: 4,
  commonRules,
};
