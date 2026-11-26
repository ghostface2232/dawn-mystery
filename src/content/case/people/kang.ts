import type { Person } from './types';

export const kang: Person = {
  id: "kang",
  name: "강태오",
  age: 41,
  role: "지입 화물기사",
  voice: {
    register: "낮은 목소리의 존댓말.",
    length: "한 호흡에 한 가지 사실만 말하고 질문이 끝날 때까지 기다린다.",
    habit: "소유권과 운송 책임을 구별하고 액수 이야기는 피한다.",
    samples: [
      "차는 제 겁니다. 뒤에 실린 짐은 아니고요.",
      "배차 받은 대로 싣고 왔습니다."
    ]
  },
  aboard: "건축 자재를 싣고 제주에 납품하러 간다.",
  openingConcern: "입항하면 자재를 인계해야 한다. 일이 끊기면 차량 할부를 감당하기 어렵다.",
  goal: "입항할 때 자기 트럭과 일자리를 지키고 싶다.",
  fear: "일감이 끊기면 다음 달 트럭 할부를 못 낼까 걱정한다.",
  relationships: {
    yoon: "땅 주인 사정까진 모릅니다. 저는 실어 달라는 짐만 실었습니다.",
    seo: "서 비서님은 서류 만지는 분이죠. 배차는 백 대표한테 직접 받았습니다.",
    moon: "협찬 영상 찍는 분한테 제 트럭 찍어 달란 적 없습니다.",
    jung: "정 선생님은 이 배에서 오래 계셨다더군요. 그 정도만 압니다.",
    lee: "하역은 이준 씨가 봅니다. 저는 핸들만 잡습니다.",
    baek: "백 대표 일 끊기면 당장 차 할부가 밀립니다. 좋고 싫고 따질 처지가 아닙니다."
  },
  answers: {
    boarding: "차 싣고 바로 다인실로 올라왔습니다. 침상 있는 쪽입니다.",
    midnight: "자정쯤엔 그냥 누웠습니다. 평상복 차림으로 밤새 잤고요.",
    dawn: "새벽에 무슨 소리가 났는지는 깨 있던 사람한테 물으시죠.",
    argument: "라운지에 없었습니다. 큰소리 났다는 말만 건너 들었습니다.",
    door: "301호가 어떻게 잠기는지 화물 기사가 알 리가 있습니까.",
    bottle: "아침에 운전대 잡아야 합니다. 술은 입에도 안 댔습니다.",
    phone: "기사 전화에 배차 문자 들어오는 게 뭐 별일입니까.",
    pouch: "가죽 파우치 같은 건 제 짐 목록에 없습니다.",
    locker: "구명조끼함은 승객 다 쓰는 자리 아닙니까. 신경 안 썼습니다.",
    band: "방한 점퍼야 작업복이죠. 화물 기사들 다 비슷하게 걸칩니다.",
    patrol: "순찰 단말은 선원이 찍는 거 아닙니까. 전 카드도 없습니다.",
    cctv: "화면에 제 얼굴이 나옵니까. 아니면 이름부터 올리지 마십시오.",
    video: "선사 홍보 영상이면 찍은 사람한테 물어보십시오.",
    cargo: "신고한 짐은 건축 자재입니다. 적재 명부 보시면 나옵니다.",
    broadcast: "선내 방송은 배 탄 사람 다 듣습니다. 저 혼자 들은 게 아닙니다.",
    accused: "일감 받아먹고 산다고 사람까지 해칩니까. 근거가 있으면 내놓으시죠.",
    unknown: "못 본 건 못 봤습니다. 그런 자잘한 건 모릅니다.",
    default: "배차 때문에 탔습니다. 더 물으실 거 있습니까."
  },
  stages: [
    {
      name: "asleep",
      pose: "neutral",
      alertPose: "defensive",
      mood: "무덤덤하고 낮은 목소리",
      tense: "시선을 슬쩍 출입구 쪽으로 돌린다",
      claims: [
        "밤새 다인실에 있었습니다.",
        "평상복으로 갈아입고 줄곧 누워 있었습니다."
      ],
      deflections: {
        "동선": "다인실 침상 쪽만 짧게 가리킨다.",
        "화물": "자기 트럭과 위탁받은 짐은 별개라고 잘라 말한다."
      },
      facts: [],
      answers: {}
    },
    {
      unlock: [
        { evidence: ["original", "jacket"] },
        { evidence: ["cam2"] },
        { evidence: ["cam3"] },
        { evidence: ["pouch"] },
        { evidence: ["caught"] },
        { evidence: ["original", "manifest", "openedBox"] },
        { evidence: ["cam2", "openedBox"] },
        { evidence: ["cam3", "openedBox"] }
      ],
      name: "awake",
      pose: "evasive",
      alertPose: "angry",
      mood: "말을 한마디씩 거둬들인다",
      tense: "평상복 소매를 만지작거리며 대답을 늦춘다",
      claims: [
        "밤새 잤다는 말은 거두겠습니다.",
        "잠깐 다인실 밖으로 나갔다 왔습니다."
      ],
      deflections: {
        "목적지": "다인실 밖을 잠깐 걸었다는 선에서 입을 닫는다.",
        "화물": "적재 명부에 오른 품목만 되풀이한다."
      },
      facts: [
        {
          id: "kang.left-dorm",
          text: "안 잔 시간이 있었습니다. 잠깐 다인실 밖에 나왔습니다.",
          topic: "midnight"
        }
      ],
      answers: {
        band: "작업용 방한 점퍼는 제 물건입니다. 추우면 가끔 걸치긴 하지만 그걸로 뭘 단정하시려는 겁니까.",
        dawn: "돌아다닌 걸 숨겼습니다. 그건 인정합니다.",
        cctv: "안 나왔다는 말은 거짓말이었습니다. 거기까지만 적으시죠.",
        boarding: "차 싣고 다인실로 올라간 것까진 사실입니다.",
        locker: "계단참을 지나다니면 누구나 조끼함 앞을 지납니다. 제가 거기 손댈 이유가 없습니다.",
        accused: "밤새 잤다고 둘러댄 건 잘못했습니다. 그렇다고 그 말 하나로 제가 범인이 됩니까."
      }
    },
    {
      unlock: [
        { evidence: ["pouch"] },
        { evidence: ["caught"] },
        { evidence: ["original", "manifest", "openedBox"] },
        { evidence: ["cam2", "openedBox"] },
        { evidence: ["cam3", "openedBox"] }
      ],
      name: "confession",
      pose: "broken",
      alertPose: "nervous",
      mood: "거친 두 손을 무릎 위에 펴고 앉는다",
      tense: "가족 얘기가 닿자 목이 메어 말을 잇지 못한다",
      claims: [
        "백 대표를 제가 밀었습니다.",
        "현장도 제 손으로 손댔습니다."
      ],
      deflections: {
        "고의": "죽일 작정은 아니었다며 몸싸움 전후를 애써 나눈다.",
        "금액": "장부에 얼마가 적혔는지까지는 들여다보지 않았다고 말한다."
      },
      facts: [
        {
          id: "kang.pushed-baek",
          text: "멱살을 쥐고 밀쳤습니다. 대표가 그대로 뒤로 넘어지면서 협탁 모서리에 뒤통수를 찧었어요.",
          topic: "accused"
        },
        {
          id: "kang.coerced",
          text: "검문에서 걸리면 제가 짐에 몰래 끼워 빼돌린 걸로 총대 메라고 했습니다. 안 그러면 각서로 당장 트럭 압류하고 집 보증금까지 털겠다고요.",
          topic: "cargo"
        },
        {
          id: "kang.staged-bottle",
          text: "정신이 나가서… 술 마시다 넘어진 것처럼 보이려고 테이블 위 소주병을 바닥에 굴렸습니다.",
          topic: "bottle"
        },
        {
          id: "kang.threw-phone",
          text: "호출 문자 흔적을 없애야 해서 전화기를 집어 들고 우현 난간 밖으로 던졌습니다.",
          topic: "phone"
        },
        {
          id: "kang.hid-pouch",
          text: "각서랑 열쇠 든 가죽 파우치는 C-2 구명조끼 밑바닥에 쑤셔 넣었습니다.",
          topic: "pouch"
        },
        {
          id: "kang.used-stairs",
          text: "대표 문자 받고 우현 바깥 계단으로 301호에 올라갔습니다.",
          topic: "door"
        }
      ],
      answers: {
        midnight: "열두 시가 넘어도 눈이 안 감겼습니다. 열여덟 분쯤 문자를 확인했어요.",
        band: "등에 X자 반사띠 달린 제 점퍼 맞습니다. 바깥 계단이 추워서 걸치고 올라갔습니다.",
        cctv: "화질이 뭉개져서 못 알아볼 거라고 생각했습니다. 화면 끝을 스친 건 접니다.",
        locker: "다인실은 사방이 트여 있어서 남들 눈 때문에 파우치를 열어 볼 수도 없었습니다.",
        video: "전화기를 던지자마자 선미 쪽에서 카메라 불빛이 번쩍했습니다. 파우치만 움켜쥔 채 그대로 물러섰어요.",
        dawn: "평상복으로 갈아입고 누운 뒤에도, 다섯 시에 차량 갑판 열릴 시간만 세고 있었습니다."
      }
    }
  ]
};
