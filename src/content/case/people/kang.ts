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
      "차는 제 겁니다. 짐은 아닙니다.",
      "받은 배차대로 왔습니다."
    ]
  },
  aboard: "건축 자재를 싣고 제주에 납품하러 간다.",
  openingConcern: "입항하면 자재를 인계해야 한다. 일이 끊기면 차량 할부를 감당하기 어렵다.",
  goal: "입항할 때 자기 트럭과 일자리를 지키고 싶다.",
  fear: "일감이 끊기면 다음 달 트럭 할부를 못 낼까 걱정한다.",
  relationships: {
    yoon: "땅 주인 사정은 모릅니다. 저는 실어 달라는 것만 실어요.",
    seo: "서 비서님은 서류 보는 분이죠. 배차는 대표가 줬습니다.",
    moon: "협찬 찍는 분한테 제 차 찍어 달란 적 없습니다.",
    jung: "정 선생은 이 배에서 오래 일했다지요.",
    lee: "이준 씨가 하역을 봅니다. 차를 운전하는 건 접니다.",
    baek: "백 대표 일 안 받으면 할부가 밀립니다. 좋고 싫고 할 처지가 아닙니다."
  },
  answers: {
    boarding: "짐 실은 뒤에는 다인실로 갔습니다. 침대 있는 데요.",
    midnight: "자정 무렵엔 누웠습니다. 평상복 입고 밤새 잤어요.",
    dawn: "새벽에 무슨 소리가 났는지는 깬 사람한테 물으시죠.",
    argument: "라운지에 없었습니다. 큰소리 났다는 얘기만 돕니다.",
    door: "301호가 어떻게 잠기는지 기사가 알겠습니까.",
    bottle: "저는 운전해야 합니다. 술 안 마셨습니다.",
    phone: "제 전화에 배차 연락 오는 건 이상한 일 아닙니다.",
    pouch: "그런 가죽 물건은 제 짐 목록에 없습니다.",
    locker: "조끼함은 승객들 다 쓰는 데 아닙니까.",
    band: "방한 점퍼는 작업복입니다. 기사들 다 비슷하게 입어요.",
    patrol: "체크 단말은 선원이 찍죠. 기사는 카드도 없습니다.",
    cctv: "화면에 얼굴이 있습니까. 없으면 제 이름부터 적지 마세요.",
    video: "선사 영상이면 찍은 사람한테 물으세요.",
    cargo: "트럭에 신고한 건 건축 자재입니다. 명부 보세요.",
    broadcast: "안내 방송은 다 같이 듣습니다. 저만 들은 게 아닙니다.",
    accused: "일감 받아 산다고 사람까지 해칩니까. 근거를 주시죠.",
    unknown: "못 본 건 못 봤다고 해야죠. 색은 모릅니다.",
    default: "배차 때문에 탔습니다. 더 물으실 게 있습니까."
  },
  stages: [
    {
      name: "asleep",
      pose: "neutral",
      alertPose: "defensive",
      mood: "낮게 대답한다",
      tense: "시선만 출입구로 돌린다",
      claims: [
        "밤새 다인실에 있었습니다.",
        "평상복 차림으로 누웠습니다."
      ],
      deflections: {
        "동선": "다인실 침상을 가리킨다.",
        "화물": "본인 물건과 위탁 화물을 구분한다."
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
        { evidence: ["original", "manifest", "box"] }
      ],
      name: "awake",
      pose: "evasive",
      alertPose: "angry",
      mood: "한마디씩 고쳐 말한다",
      tense: "옷깃을 만지며 대답을 늦춘다",
      claims: [
        "밤새 잤다는 말은 거두겠습니다.",
        "잠깐 나왔습니다."
      ],
      deflections: {
        "목적지": "다인실 밖으로 나왔다는 데서 멈춘다.",
        "화물": "서류에 적힌 품목만 말한다."
      },
      facts: [
        {
          id: "kang.left-dorm",
          text: "안 잔 시간이 있었습니다. 다인실 밖에 나왔어요.",
          topic: "midnight"
        }
      ],
      answers: {
        band: "제 점퍼는 제 겁니다. 언제 뭘 걸쳤는지 다시 생각해 보겠습니다.",
        dawn: "돌아다닌 걸 숨겼습니다. 그건 인정합니다.",
        cctv: "나온 적 없다는 말은 틀렸습니다. 그만 적으세요.",
        boarding: "짐 싣고 다인실로 간 것까지는 사실입니다.",
        locker: "조끼함 앞을 지나는 것하고 여는 건 다른 일입니다.",
        accused: "밤새 잤다는 말은 잘못했습니다. 그 말 하나로 다 정해진 건 아니잖습니까."
      }
    },
    {
      unlock: [
        { evidence: ["pouch"] },
        { evidence: ["caught"] },
        { evidence: ["original", "manifest", "box"] }
      ],
      name: "confession",
      pose: "broken",
      alertPose: "nervous",
      mood: "양손을 펴고 앉는다",
      tense: "가족을 언급할 때 말을 잇지 못한다",
      claims: [
        "대표를 제가 밀었습니다.",
        "현장을 그대로 두지 않았습니다."
      ],
      deflections: {
        "고의": "몸싸움 전후로 구분해서 말한다.",
        "금액": "장부에 적힌 숫자까지 읽은 건 아니라고 한다."
      },
      facts: [
        {
          id: "kang.pushed-baek",
          text: "멱살을 잡고 밀었습니다. 대표가 협탁에 뒤통수를 부딪혔어요.",
          topic: "accused"
        },
        {
          id: "kang.coerced",
          text: "검문에서 걸리면 제가 빼돌린 짐이라고 하랬습니다. 안 그러면 각서로 집 보증금까지 털겠다고요.",
          topic: "cargo"
        },
        {
          id: "kang.staged-bottle",
          text: "술 마시다 넘어진 것처럼 병을 바닥에 굴렸습니다.",
          topic: "bottle"
        },
        {
          id: "kang.threw-phone",
          text: "문자를 없애려고 전화기를 챙겨서 우현 난간 밖으로 던졌습니다.",
          topic: "phone"
        },
        {
          id: "kang.hid-pouch",
          text: "각서랑 열쇠 든 파우치는 C-2 조끼 밑에 넣었습니다.",
          topic: "pouch"
        },
        {
          id: "kang.used-stairs",
          text: "대표 연락 받고 우현 바깥 계단으로 301호에 올라갔습니다.",
          topic: "door"
        }
      ],
      answers: {
        midnight: "열두 시가 넘어서도 못 잤습니다. 열여덟 분쯤 문자를 확인했어요.",
        band: "등에 X자 달린 제 점퍼 맞습니다. 바깥 계단이 추워서 걸쳤어요.",
        cctv: "뭉개져 보인다고 제가 아니라고 했습니다. 제가 지나갔어요.",
        locker: "다인실에선 남들 눈이 있어 파우치를 열 수도 없었습니다.",
        video: "선미 쪽에 불빛이 번쩍했습니다. 파우치까지 들고 물러섰어요.",
        dawn: "평상복으로 돌아온 뒤에도 갑판 열릴 시간만 생각했습니다."
      }
    }
  ]
};
