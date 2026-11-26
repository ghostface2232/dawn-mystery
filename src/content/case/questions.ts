import { words } from './evidence';

interface QuestionTopic {
  keywords: string[];
  question: string;
}

export const subjects: Record<string, QuestionTopic> = {
  coffee: {
    keywords: ["종이컵", "커피"],
    question: '커피나 종이컵에 관해 기억나는 게 있습니까?'
  },
  video: {
    keywords: ["원본", "사진", "영상", "촬영", "편집", "편집본", "찍", "타임코드"],
    question: '촬영한 사진이나 영상에 관해 설명해 주시겠습니까?'
  },
  paper: {
    keywords: ["결재", "계약서", "계약", "서류"],
    question: '서류철은 어디서 보셨습니까?'
  },
  landing: {
    keywords: ["계단", "손짓"],
    question: '계단참에서 누구를 봤습니까?'
  },
  wall: {
    keywords: ["벽", "옆방"],
    question: '옆방에서 들은 게 있습니까?'
  },
  unknown: {
    keywords: ["별개인 질문", "구두", "신발 색", "혈액형", "생일"],
    question: '직접 보지 못하신 세부 사항도 기억나시는 게 있습니까?'
  },
  boarding: {
    keywords: ["승선", "출항", "탄 이유", "배를 타", "배에 타"],
    question: '승선할 때는 어디에 계셨습니까?'
  },
  midnight: {
    keywords: ["자정", "잠", "동선", "밤새"],
    question: '자정 무렵의 동선을 말씀해 주세요.'
  },
  dawn: {
    keywords: ["새벽", "01:10", "발견", "시신"],
    question: '새벽에 직접 본 일을 말씀해 주세요.'
  },
  argument: {
    keywords: ["언쟁", "라운지", "폭언", "말다툼"],
    question: '라운지에서 벌어진 말다툼을 어떻게 기억하십니까?'
  },
  door: {
    keywords: ["문틈", "301", "도어클로저", "문 앞"],
    question: '301호 문은 어떤 상태였습니까?'
  },
  bottle: {
    keywords: ["소주", "술병", "카펫"],
    question: '소주병에 대해 직접 확인한 게 있습니까?'
  },
  phone: {
    keywords: ["전화", "문자", "휴대폰"],
    question: '전화나 문자에 관해 기억나는 게 있습니까?'
  },
  pouch: {
    keywords: ["파우치", "가죽"],
    question: '가죽 파우치에 관해 아는 게 있습니까?'
  },
  locker: {
    keywords: ["보관함", "구명조끼", "사물함", "락커", "C-2"],
    question: '구명조끼 보관함 쪽에 대해 아시는 게 있습니까?'
  },
  band: {
    keywords: ["반사띠", "점퍼", "작업복"],
    question: '반사띠나 점퍼의 무늬를 기억하십니까?'
  },
  patrol: {
    keywords: ["순찰", "태그", "리더기", "단말기"],
    question: '순찰이나 리더기 기록에 관해 확인하신 게 있습니까?'
  },
  cctv: {
    keywords: ["CCTV", "감시", "모니터", "카메라 화면"],
    question: '감시 영상(CCTV)에 관해 아시는 게 있습니까?'
  },
  stern: {
    keywords: ["선미", "제한선", "렌즈캡"],
    question: '선미 쪽 사정을 아는 대로 말씀해 주세요.'
  },
  cargo: {
    keywords: ["화물", "차량", "트럭", "방수문", "공구함", "각서", "장부", "열쇠", "협박", "비자금", "동기"],
    question: '화물이나 차량 갑판 얘기를 들으셨습니까?'
  },
  audio: {
    keywords: ['음성', '녹음', '현장음', '담배'],
    question: '현장음에 관해 설명해 주시겠습니까?'
  },
  sponsor: {
    keywords: ['협찬', '홍보팀', '위약금'],
    question: '협찬 계약에 관해 말씀해 주시겠습니까?'
  },
  broadcast: {
    keywords: ["방송"],
    question: '선내 방송이나 배 안에 도는 말은 어떻게 생각하십니까?'
  },
  accused: {
    keywords: ["범인", "거짓말", "책임", "누명", "모순", "솔직히", "앞뒤가"],
    question: '지금 진술에 모순이 있다는 지적에 어떻게 답하시겠습니까?'
  },
  visitor: {
    keywords: ["방문자", "다음 사람", "00:12", "다음 손님"],
    question: '다음 방문자에 관한 얘기는 없었습니까?'
  },
  yoon: {
    keywords: ["윤세라", "윤 선생"],
    question: '윤세라 씨를 어떻게 생각하십니까?'
  },
  seo: {
    keywords: ["서유진", "서 비서"],
    question: '서유진 씨를 어떻게 생각하십니까?'
  },
  kang: {
    keywords: ["강태오", "강 기사"],
    question: '강태오 씨를 어떻게 생각하십니까?'
  },
  moon: {
    keywords: ["문하린", "문 양"],
    question: '문하린 씨를 어떻게 생각하십니까?'
  },
  jung: {
    keywords: ["정만수", "정 선생"],
    question: '정만수 씨를 어떻게 생각하십니까?'
  },
  lee: {
    keywords: ["이준", "이 선원"],
    question: '이준 씨를 어떻게 생각하십니까?'
  },
  baek: {
    keywords: ["백상철", "백 대표", "피해자"],
    question: '백상철 대표는 어떤 사람이었습니까?'
  },
  default: {
    keywords: [],
    question: '그때 상황을 말씀해 주세요.'
  }
};

/** Only neutral authored questions cross the boundary while a secret is still sealed. */
export function safeQuestion(utterance: string) {
  const normalized = utterance.normalize('NFKC').toLowerCase();
  const matches = Object.values(subjects).filter(topic => topic.keywords.some(word => normalized.includes(word.toLowerCase())));
  if (matches.length) return matches.map(topic => topic.question).join(' ');
  return words.introductions.some(word => utterance.includes(word)) ? words.safeQuestion : words.unknownQuestion;
}
