import type { Actor, Frame, SpotId, ZoneId } from '../../contracts/sim';
import type { CharacterId } from '../../contracts/brain';
export const cast: CharacterId[] = ['yoon', 'seo', 'kang', 'moon', 'jung', 'lee'];
const outfits: Record<Actor, string> = {
  kang: '평상복',
  lee: '갑판원 근무복',
  moon: '후드',
  jung: '마도로스 모자',
  seo: '트렌치코트',
  yoon: '외투',
  baek: '정장',
  purser: '사무장 근무복'
};
export function frame(who: Actor, t: number, zone: ZoneId, spot: SpotId = zone, activity = '머무름', jacket = false): Frame {
  return {
    t,
    zone,
    spot,
    activity,
    outfit: jacket ? '방한 작업 점퍼' : outfits[who],
    band: jacket ? 'x' : who === 'lee' || who === 'purser' ? 'horizontal' : 'none'
  };
}
interface Cue {
  t: number;
  zone: ZoneId;
  spot?: SpotId;
  activity?: string;
  jacket?: boolean;
}
const cues: Record<Actor, Cue[]> = {
  baek: [
    { t: -70, zone: '301' },
    { t: -25, zone: 'lounge' },
    { t: -20, zone: 'lounge', spot: 'lounge', activity: '부지 문제로 언쟁' },
    { t: -10, zone: '301', spot: 'table', activity: '변호사 연락 수신' },
    { t: 5, zone: '301', spot: 'table', activity: '서류 결재' },
    { t: 12, zone: '301', spot: 'table', activity: '화물 기사에게 문자 발송' },
    { t: 14, zone: '301', spot: 'lavatory' },
    { t: 18, zone: '301', spot: 'table' },
    { t: 25, zone: '301', spot: 'bedside', activity: '인수 각서를 내보이며 협박' },
    { t: 31, zone: '301', spot: 'bedside', activity: '협탁에 부딪혀 사망' }
  ],
  kang: [
    { t: -70, zone: 'vehicle', spot: 'truck', activity: '개방 시각 문의' },
    { t: -62, zone: 'dorm' },
    { t: 18, zone: 'dorm', spot: 'dorm', activity: '문자 확인 후 점퍼 착용', jacket: true },
    { t: 19, zone: 'stairs', spot: 'stairs', activity: '올라감', jacket: true },
    { t: 20, zone: '301', spot: 'bedside', activity: '백상철과 대면', jacket: true },
    { t: 31, zone: '301', spot: 'bedside', activity: '몸싸움', jacket: true },
    { t: 33, zone: '301', spot: 'table', activity: '현장 위장 및 소지품 수거', jacket: true },
    { t: 35, zone: 'stairs', spot: 'stairs', activity: '내려감', jacket: true },
    { t: 36, zone: 'passage-starboard', spot: 'passage-starboard', activity: '휴대폰 투기 후 물러남', jacket: true },
    { t: 37, zone: 'landing', spot: 'pillar', activity: '은닉처로 이동', jacket: true },
    { t: 38, zone: 'landing', spot: 'C-2', activity: '파우치 은닉', jacket: true },
    { t: 39, zone: 'dorm', spot: '204', activity: '옷 갈아입기' },
    { t: 40, zone: 'dorm' }
  ],
  yoon: [
    { t: -70, zone: '302' },
    { t: -25, zone: 'lounge' },
    { t: -20, zone: 'lounge', spot: 'lounge', activity: '부지 문제로 언쟁' },
    { t: -16, zone: '302' },
    { t: 44, zone: 'corridor', spot: '301-gap' },
    { t: 45, zone: '301', spot: 'bedside', activity: '시신 목격' },
    { t: 46, zone: '302' },
    { t: 78, zone: 'lounge' }
  ],
  seo: [
    { t: -70, zone: '303' },
    { t: -22, zone: 'lounge' },
    { t: -20, zone: 'lounge', activity: '결재철을 안고 한 걸음 물러남' },
    { t: -15, zone: '303' },
    { t: 5, zone: '301', spot: 'table', activity: '결재 요청' },
    { t: 12, zone: '301', spot: 'table', activity: '화물 방문 예고를 들음' },
    { t: 15, zone: '301', spot: 'table', activity: '계약서 촬영' },
    { t: 16, zone: '303' }
  ],
  moon: [
    { t: -70, zone: '304' },
    { t: -20, zone: 'lounge' },
    { t: 24, zone: 'stern' },
    { t: 29, zone: 'stern', spot: 'crew-end', activity: '광각 촬영' },
    { t: 42, zone: '304' },
    { t: 75, zone: 'stern' }
  ],
  jung: [
    { t: -70, zone: 'vehicle', spot: 'truck', activity: '기사와 대화' },
    { t: -66, zone: 'store' },
    { t: -24, zone: 'lounge', activity: '종이컵 두 개를 포개 들고 있음' },
    { t: 2, zone: 'dorm' },
    { t: 67, zone: 'store', activity: '커피와 멀미약을 챙김' },
    { t: 68, zone: 'store', activity: '계단참에 손을 들어 인사함' },
    { t: 69, zone: 'store' }
  ],
  lee: [
    { t: -70, zone: 'crew-hall' },
    { t: 0, zone: 'corridor', spot: 'reader', activity: '정각 순찰 태그' },
    { t: 4, zone: 'back-stair' },
    { t: 6, zone: 'crew-lounge' },
    { t: 30, zone: 'crew-lounge', spot: 'crew-lounge', activity: '졸음' },
    { t: 65, zone: 'back-stair' },
    { t: 68, zone: 'landing', activity: '편의점 앞을 바라보고 계단을 오름' },
    { t: 70, zone: 'corridor', spot: '301-gap', activity: '경고등 확인' },
    { t: 70, zone: '301', spot: 'bedside', activity: '시신 확인 및 보고' },
    { t: 76, zone: 'corridor', spot: 'reader' }
  ],
  purser: [
    { t: -70, zone: 'office' },
    { t: 72, zone: '301' },
    { t: 75, zone: 'office', spot: 'office', activity: '선장이 위성·무선으로 제주해경과 관제에 보고한 내용을 확인' },
    { t: 80, zone: '301' }
  ]
};
export function nightTracks() {
  return Object.fromEntries(Object.entries(cues).map(([actor, list]) => [actor, list.map(cue => frame(actor as Actor, cue.t, cue.zone, cue.spot, cue.activity, cue.jacket))])) as Record<Actor, Frame[]>;
}
