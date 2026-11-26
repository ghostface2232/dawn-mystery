import type { CharacterId } from '../../contracts/brain';
import type { ReportField, Option, Place, SpotId, ZoneId } from '../../contracts/sim';
import { lockers } from './ship';
type ObjectData = Option & Place & {
  description: string;
  minutes: number;
};
export const objects: ObjectData[] = [
  {
    id: 'stain',
    label: '소주병과 카펫',
    description: '굳은 핏자국 위로 술이 덮여 가장자리가 번졌다. 젖은 얼룩의 중심은 병 입구와 어긋나 있다.',
    zone: '301',
    spot: 'bedside',
    minutes: 10
  },
  {
    id: 'watch',
    label: '금 간 손목시계',
    description: '유리는 깨졌지만 초침은 아직 움직인다.',
    zone: '301',
    spot: 'bedside',
    minutes: 10
  },
  {
    id: 'table',
    label: '협탁과 테이블',
    description: '협탁 모서리에 피가 묻었다. 서류 테이블 위는 비어 있어 술병이나 소지품이 보이지 않는다.',
    zone: '301',
    spot: 'table',
    minutes: 10
  },
  {
    id: 'closer',
    label: '도어클로저',
    description: '문을 가볍게 놓자 3cm를 남기고 멈춘다. 경고등이 깜빡인다.',
    zone: 'corridor',
    spot: '301-gap',
    minutes: 10
  },
  {
    id: 'gap',
    label: '복도 시야각',
    description: '3cm 틈에서는 협탁 뒤가 보이지 않는다.',
    zone: 'corridor',
    spot: '301-gap',
    minutes: 10
  },
  {
    id: 'reader',
    label: '리더기 태그',
    description: '사무장 카드를 대자 확인음과 함께 정상 인식됐다.',
    zone: 'corridor',
    spot: 'reader',
    minutes: 10
  },
  {
    id: 'log',
    label: '순찰 기록',
    description: '00:00 태그 정상. 00:30 태그 없음.',
    zone: 'server',
    spot: 'server',
    minutes: 10
  },
  {
    id: 'manifest',
    label: '화물 적재 명부',
    description: '강태오 차량에는 건축 자재만 신고되어 있다.',
    zone: 'office',
    spot: 'office',
    minutes: 10
  },
  {
    id: 'box',
    label: '철제 공구함',
    description: '강태오 트럭 자재 뒤쪽에 자물쇠가 채워진 철제 공구함이 놓여 있다.',
    zone: 'vehicle',
    spot: 'truck',
    minutes: 15
  },
  {
    id: 'jacket',
    label: '204번 사물함',
    description: '강태오의 방한 작업 점퍼다. 등판에 반사띠 두 줄이 X자로 교차한다.',
    zone: 'dorm',
    spot: '204',
    minutes: 10
  },
  {
    id: 'cap',
    label: '렌즈캡',
    description: '선미 작업 구역 표시선 안쪽 바닥에 카메라 렌즈캡이 떨어져 있다.',
    zone: 'stern',
    spot: 'crew-end',
    minutes: 10
  },
  ...lockers.map(id => ({
    id, label: id + ' 구명조끼함', description: '구명조끼가 가지런히 놓여 있다.',
    zone: 'landing' as const, spot: id, minutes: 10
  }))
];
export const exhibits: Record<string, string> = {
  pouch: '가죽 모서리에 피가 묻었다. 안에 작은 열쇠와 강태오 명의 인수 각서, 현금 출납 장부가 들어 있다.',
  disturbed: 'C-2 보관함 안 구명조끼가 비뚤어져 바닥이 드러나 있다.',
  caught: '강태오가 C-2 구명조끼 밑에서 갈색 가죽 파우치를 꺼내는 장면.',
  openedBox: '공구함이 열려 있다. 윗단의 공구와 자재 아래에 현금 다발과 거래 장부가 들어 있다.',
  matchedKey: '파우치 속 열쇠가 공구함 자물쇠에 맞는다. 안에는 현금 다발과 거래 장부가 들어 있다.',
  edited: '편집 영상에서 00:36 전후 타임코드가 건너뛴다.',
  original: '00:36 광각 원본. 우현 난간 쪽 점퍼 등판에 선명한 황색 X자 반사띠가 보인다.',
  seoPhoto: '00:15 계약서 사진 구석에 서 있는 소주병과 휴대폰, 갈색 가죽 파우치가 보인다.',
  ambiguous: '00:36 출입구 가장자리. 노이즈에 반사띠가 번져 무늬를 구분할 수 없다.',
  cam2: '평상복 차림의 강태오가 보관함 쪽으로 걸어간다.',
  cam3: '평상복 차림의 강태오가 우현 측면 출입구를 지난다.'
};
export const words = {
  unavailable: '지금은 그렇게 할 수 없다.',
  empty: '특이 사항이 없다.',
  movement: '감시 화면에 움직임이 잡혔다.',
  opened: '차량 갑판 방수문이 열렸다.',
  normal: '감시 화면에 잡힌 동선을 확인했다.',
  buy: '자판기에서 음료 구입',
  retrieve: '보관함 확인',
  dispose: '난간으로 이동',
  searchTruck: '차량 확인',
  rules: ['직접 알지 못하는 세부 사항은 모른다고 답한다.', '들은 말은 출처와 함께 전한다.'],
  muffled: '웅성거림',
  unknownQuestion: '기억과 별개인 질문입니다.',
  introductions: ['상황', '말씀', '처음', '이야기', '진술', '안녕'],
  safeQuestion: '그때 상황을 말씀해 주시겠어요?',
  rumorPrefix: '다들 그러던데, ',
  interviewRumor: '사무장이 그날 밤 행적을 묻고 다닌대요.',
  pressureRumor: '사무장이 진술이 앞뒤가 맞는지 따져 물었대요.',
  evidenceShown: '사무장이 수첩의 자료를 내밀었다.',
  plain: '평상복',
  blurred: '빛 번짐',
  unknown: '식별 불가',

  locker: '사무장이 보관함 주변을 살핀다는 말이 돌아요.',
  lockerTerms: ['보관함', '파우치', '구명조끼', 'C-2', '락커']
};
export const evidenceGroups = [
  { id: 'staging', label: '소주병과 카펫', objectTags: ['stain', 'seoPhoto'] },
  { id: 'window', label: '사망 시각과 사라진 소지품', objectTags: ['watch', 'table', 'seoPhoto', 'yoon-account', 'yoon.entered-at-0045', 'yoon.saw-body'] },
  { id: 'patrol', label: '순찰 태그 기록', objectTags: ['reader', 'log'] },
  { id: 'door', label: '문틈과 도어클로저', objectTags: ['gap', 'closer'] },
  { id: 'video', label: '광각 촬영 원본', objectTags: ['cap', 'edited', 'original', 'ambiguous', 'jacket'] },
  { id: 'locker', label: '보관함의 갈색 파우치', objectTags: ['C-2', 'pouch', 'disturbed', 'caught', 'cam2', 'cam3'] },
  { id: 'cargo', label: '적재 명부와 공구함', objectTags: ['manifest', 'box'] }
];
const options: Record<string, Option[]> = {
  victim: [{ id: 'baek', label: '백상철' }, { id: 'lee', label: '이준' }],
  time: [{ id: 'window', label: '00:15~00:45' }, { id: 'early', label: '00:00 이전' }],
  place: [{ id: '301', label: '301호' }, { id: 'lounge', label: '라운지' }],
  cause: [{ id: 'impact', label: '몸싸움 중 협탁 추돌' }, { id: 'fall', label: '단독 낙상' }],
  culprit: [{ id: 'kang', label: '강태오' }, { id: 'yoon', label: '윤세라' }, { id: 'lee', label: '이준' }, { id: 'seo', label: '서유진' }, { id: 'moon', label: '문하린' }, { id: 'jung', label: '정만수' }],
  removed: [{ id: 'both', label: '휴대폰과 가죽 파우치' }, { id: 'phone', label: '휴대폰만' }],
  staging: [{ id: 'drunk', label: '만취 낙상' }, { id: 'none', label: '위장 없음' }],
  motive: [{ id: 'threat', label: '미신고 비자금 적발 시 책임 전가 협박' }, { id: 'land', label: '부지 계약 분쟁' }]
};
export const conduct: Record<string, string> = {
  yoon: '계약서를 찾으러 들어갔다 시신을 보고 도주',
  seo: '내부고발을 위해 이면계약서 촬영',
  kang: '책임 전가 협박에 몸싸움 후 현장 위장',
  moon: '선미 제한구역 촬영과 협찬 관련 발언 은폐',
  jung: '화물기사에게 개방 시각 안내 후 승객들과 대화',
  lee: '휴게실에서 졸다 순찰 누락'
};
export const reportSlots: Record<string, Option[]> = Object.fromEntries(Object.entries(options).map(([key, list]) => [key, list.slice().sort((a, b) => a.id < b.id ? -1 : 1)]));
export const conductKey: Record<string, string> = {
  jung: 'account-0', seo: 'account-1', moon: 'account-2', lee: 'account-3', yoon: 'account-4', kang: 'account-5'
};
reportSlots.conduct = Object.entries(conductKey).map(([character, id]) => ({ id, label: conduct[character]! }));
const prompts: Record<string, { label: string; description: string }> = {
  victim: { label: '피해자', description: '숨진 사람을 고르세요.' },
  time: { label: '사망 시간대', description: '서로 다른 목격으로 좁혀진 시간대를 고르세요.' },
  place: { label: '사망 장소', description: '치명상을 입은 장소를 고르세요.' },
  cause: { label: '직접 사인', description: '치명상을 입은 경위를 고르세요.' },
  culprit: { label: '피의자', description: '사건을 일으킨 사람을 고르세요.' },
  removed: { label: '사라진 물건', description: '사건 뒤 현장에서 없어진 소지품을 고르세요.' },
  staging: { label: '현장 위장', description: '현장을 무엇처럼 꾸몄는지 고르세요.' },
  motive: { label: '동기', description: '몸싸움으로 이어진 사정을 고르세요.' },
  evidence1: { label: '근거 자료 1', description: '수첩에서 첫 번째 근거 자료를 고르세요.' },
  evidence2: { label: '근거 자료 2', description: '첫 자료를 뒷받침하는 다른 자료를 고르세요.' }
};
export const reportFields: ReportField[] = [
  ...Object.entries(prompts).map(([id, prompt]) => ({ id, ...prompt, target: id.startsWith('evidence') ? 'evidence' as const : 'answer' as const, options: reportSlots[id] ?? [] })),
  ...reportSlots.culprit!.map(person => ({
    id: 'conduct.' + person.id, label: person.label + '의 행적', target: 'conduct' as const, character: person.id as CharacterId,
    description: '그날 밤 이 사람이 실제로 한 일을 고르세요.', options: reportSlots.conduct!
  }))
];
export const answerKey = { victim: 'baek', time: 'window', place: '301', cause: 'impact', culprit: 'kang', removed: 'both', staging: 'drunk', motive: 'threat' };
