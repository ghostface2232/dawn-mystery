import type { Person } from './types';

export const seo: Person = {
  id: "seo",
  name: "서유진",
  age: 34,
  role: "대표 비서",
  voice: {
    register: "업무 보고처럼 또렷한 존댓말.",
    length: "먼저 시간을 말하고 관찰과 해석을 두 문장으로 나눈다.",
    habit: "정확하지 않은 주어를 바로잡는다.",
    samples: [
      "결재 시각과 퇴실 시각은 다릅니다.",
      "들었다고 했습니다. 봤다는 뜻은 아닙니다."
    ]
  },
  aboard: "제주 본계약 서류를 챙기는 출장이다.",
  openingConcern: "인계할 서류를 정리하려 한다. 확인되지 않은 시각이 회사 기록에 남지 않기를 바란다.",
  goal: "인계 전에 공식 결재 시각을 바로잡고 싶다.",
  fear: "마지막 결재 방문이 자기에게 불리하게 해석될까 걱정한다.",
  relationships: {
    yoon: "윤 선생님은 계약 당사자 가족입니다. 민원인이라는 말은 맞지 않아요.",
    kang: "강 기사님 배차는 제 담당이 아닙니다.",
    moon: "문하린 씨는 선사 협찬으로 오셨죠. 저희 회사 직원은 아닙니다.",
    jung: "정 선생님은 이름을 붙여서 얘기하시더군요. 누가 했던 말인지 꼭 확인하세요.",
    lee: "이준 씨 근무표를 제게 보여 준 적은 없습니다.",
    baek: "대표님은 구두로 지시하시고 서명은 다른 분에게 맡기곤 했습니다."
  },
  answers: {
    paper: "고성이 들려 결재철을 가슴에 붙이고 한 발 물러났습니다. 그때는 서류를 펴지도 않았습니다.",
    boarding: "303호에 서류를 뒀습니다. 제주에 내리면 바로 결재본을 넘길 예정이었어요.",
    midnight: "다섯 분에 들어가 십오 분에 나왔습니다. 자정이 지난 뒤입니다.",
    dawn: "퇴실 뒤에는 303호로 돌아갔습니다. 이후 방문객 명단은 없습니다.",
    argument: "라운지에서 윤 선생님 목소리를 들었습니다. 그 말이 계약 때문이라는 건 압니다.",
    door: "301호에 들어간 건 업무 때문입니다. 퇴실할 때 문이 잠겼는지는 확인하지 않았습니다.",
    bottle: "결재 중에는 술을 따르지 않았습니다.",
    phone: "수신 기록을 제가 대신 조회할 권한은 없습니다.",
    pouch: "대표님 개인 소지품은 인계 목록에 안 적습니다.",
    locker: "구명조끼는 선사 비품이죠. 저희 서류 목록에서는 찾으실 수 없습니다.",
    band: "작업복 무늬로 특정인을 지목할 위치에 없었습니다.",
    patrol: "순찰표와 결재철은 다른 기록입니다.",
    cctv: "특등실 복도에는 카메라가 없다고 안내받았습니다.",
    video: "협찬 영상의 편집 권한까지 제가 맡지는 않습니다.",
    cargo: "화물 서류는 선적 명부를 대조하시는 편이 정확합니다.",
    broadcast: "방송해도 되는 정보와 이름을 먼저 구분해 주십시오.",
    accused: "대표님께 마지막으로 결재를 받은 건 인정합니다. 마지막 목격자라고 단정하진 마세요.",
    unknown: "구두 색은 적어 두지 않았습니다. 지금 말씀드리면 추측입니다.",
    default: "서류부터 시간 순으로 놓고 말씀드리겠습니다."
  },
  stages: [
    {
      name: "business",
      pose: "neutral",
      alertPose: "defensive",
      mood: "격식을 지킨다",
      tense: "업무 범위만 강조한다",
      claims: [
        "결재를 받고 00:15에 나왔습니다.",
        "그때까지 대표님은 살아 계셨습니다."
      ],
      deflections: {
        "연락": "결재와 별개의 사담이라고 한다.",
        "개인 기록": "제출 대상 문서부터 특정해 달라고 한다."
      },
      facts: [],
      answers: {}
    },
    {
      unlock: [
        { pressure: true },
        { relevantQuestions: 2 },
        { evidence: ["table"] },
        { evidence: ["stain"] }
      ],
      name: "visitor",
      pose: "evasive",
      alertPose: "nervous",
      mood: "기억을 더듬는다",
      tense: "직접 들은 표현을 한 음절씩 고른다",
      claims: [
        "다음 방문자의 이름은 못 들었습니다.",
        "대표님은 자리를 비우라고 했습니다."
      ],
      deflections: {
        "이름": "인물을 특정한 말은 없었다고 한다.",
        "서류 사본": "개인 자료 제출이 필요한 이유를 묻는다."
      },
      facts: [
        {
          id: "seo.heard-cargo-visitor",
          text: "00:12에 “아래층에서 화물 쪽 사람 하나 올라올 거니까 넌 빨리 자리 피해”라고 하셨습니다.",
          topic: "cargo"
        },
        {
          id: "seo.saw-text",
          text: "그 말을 하시면서 휴대전화로 문자를 보내셨습니다. 받는 이름은 못 봤습니다.",
          topic: "phone"
        }
      ],
      answers: {
        boarding: "결재 일정은 알고 탔습니다. 다음 손님까지 예정된 줄은 몰랐습니다.",
        accused: "그 말까지 적어 두진 않았습니다. 방금 기억나는 그대로 옮긴 겁니다.",
        video: "제 단말을 확인하시려면 업무 자료가 왜 필요한지 설명해 주십시오."
      }
    },
    {
      unlock: [
        { evidence: ["table"] },
        { evidence: ["stain"] }
      ],
      name: "photograph",
      pose: "relieved",
      alertPose: "defensive",
      mood: "신중하지만 협조한다",
      tense: "사진을 넘기는 손이 멎는다",
      claims: [
        "제 단말로 찍었습니다.",
        "원본 시각은 손대지 않았습니다."
      ],
      deflections: {
        "촬영 범위": "프레임에 들어온 것만 설명한다.",
        "방문자": "호출받은 사람의 얼굴은 보지 못했다."
      },
      facts: [
        {
          id: "seo.photographed-contract",
          text: "00:15에 대표님이 화장실에 가신 사이 이면계약서를 찍었습니다. 사진을 보여 드리겠습니다.",
          topic: "video"
        },
        {
          id: "seo.whistleblowing",
          text: "이직해도 불법 지시가 제 책임으로 남을까 봐 내부고발 자료를 남겼습니다.",
          topic: "accused"
        },
        {
          id: "seo.bottle-upright",
          text: "사진 왼쪽에 병이 서 있습니다. 바닥이 아니라 테이블 위입니다.",
          topic: "bottle"
        },
        {
          id: "seo.phone-on-table",
          text: "사진 구석의 휴대폰은 대표님 겁니다.",
          topic: "phone"
        },
        {
          id: "seo.pouch-on-table",
          text: "휴대폰 옆 갈색 가죽 파우치도 같은 사진에 있습니다.",
          topic: "pouch"
        }
      ],
      answers: {
        midnight: "결재를 받고 곧장 나온 게 아닙니다. 십오 분에 한 일이 더 있습니다.",
        door: "제가 나올 때까지는 대표님이 살아 계셨습니다. 문을 닫은 뒤 일은 사진에도 없습니다.",
        cctv: "복도 영상 대신 제 파일 시각을 보세요. 촬영 정보까지 그대로입니다."
      }
    }
  ]
};
