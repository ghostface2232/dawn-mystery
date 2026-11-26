import type { Person } from './types';

export const moon: Person = {
  id: "moon",
  name: "문하린",
  age: 27,
  role: "협찬 여행 영상 제작자",
  voice: {
    register: "구독자와 대화하듯 가벼운 존댓말.",
    length: "장면을 한 컷씩 짧게 설명하고 계약 얘기에는 말을 고른다.",
    habit: "눈으로 본 것과 프레임에 든 것을 구분한다.",
    samples: [
      "지금 보시는 건 공개용 컷이에요.",
      "프레임 끝은 화면을 멈춰야 보여요."
    ]
  },
  aboard: "선사로부터 유료 협찬을 받아 야간 항해를 촬영한다.",
  openingConcern: "납품할 여행 영상을 마감해야 한다. 선사에서 편집본을 반려할까 신경 쓴다.",
  goal: "제주에 닿기 전에 납품본을 정리하고 싶다.",
  fear: "선사에서 납품본을 거절해 협찬 계약이 깨질까 걱정한다.",
  relationships: {
    yoon: "윤세라 씨 화난 얼굴을 썸네일로 쓸 생각 없어요.",
    seo: "서 비서님은 렌즈보다 서류를 먼저 보시는 분 같아요.",
    kang: "기사님을 찍는 게 제 협찬 주제는 아니에요.",
    jung: "정 선생님은 사람이 얘기하는 중에도 커피부터 건네세요.",
    lee: "이준 씨 근무복하고 제 후드는 화면에서 질감부터 달라요.",
    baek: "백 대표님은 제 협찬 담당자가 아니에요. 돈 준 곳은 선사예요."
  },
  answers: {
    paper: "언성이 올라가니까 서류 든 분이 한 발 물러났어요. 종이에 뭐가 쓰였는지는 안 보였고요.",
    sponsor: "제작비는 선사가 냅니다. 출연자한테 받은 돈은 없어요.",
    audio: "마이크는 카메라에 붙어 있어요. 보실 수 있는 건 공개본까지예요.",
    boarding: "304호에 가방 두고 카메라 들고 나왔어요. 배를 찍으러 왔으니까요.",
    midnight: "열두 시 지나서는 바깥쪽 풍경 컷을 잡았어요.",
    dawn: "새벽엔 방에서 편집하다 선미 쪽 공기를 쐬러 다시 나왔어요.",
    argument: "라운지에서 언성이 높았어요. 그걸 여행 영상에 넣을 일은 없죠.",
    door: "객실 문 앞은 촬영 장소로 잡지 않았어요.",
    bottle: "술병 클로즈업 같은 건 납품 목록에 없어요.",
    phone: "업로드가 안 돼요. 메신저 텍스트 정도만 겨우 나가요.",
    pouch: "파우치가 갈색인지 아닌지 제 편집본에선 못 읽어요.",
    locker: "조끼함 속까지 찍었다간 무슨 홍보 영상이 되겠어요.",
    band: "빛이 튀면 옷 윤곽이 날아가요. 저화질에선 더 그래요.",
    patrol: "순찰 단말기하고 제 카메라는 시계부터 따로 가요.",
    cctv: "감시 화면을 확대한다고 원래 없던 픽셀이 생기진 않아요.",
    video: "공개용 편집본 여기 있어요. 납품하는 버전이에요.",
    cargo: "차량 갑판은 아직 촬영 허가도 안 받았어요.",
    broadcast: "방송 나오는 동안엔 현장음 쓰기가 힘들어요.",
    accused: "촬영했다는 게 그 사람을 만졌다는 뜻은 아니잖아요.",
    unknown: "렌즈 밖에 있던 사람 구두까지 맞힐 순 없죠.",
    default: "어느 컷을 말씀하시는 거예요?"
  },
  stages: [
    {
      name: "edit",
      pose: "neutral",
      alertPose: "evasive",
      mood: "촬영용 미소를 짓는다",
      tense: "손에서 짐벌을 놓지 않는다",
      claims: [
        "보여 드린 건 공개본이에요.",
        "배 풍경 촬영이 계약 내용이에요."
      ],
      deflections: {
        "위치": "객실이 아닌 야외였다고만 한다.",
        "원본": "공개 범위부터 정해 달라고 한다."
      },
      facts: [],
      answers: {}
    },
    {
      unlock: [
        { evidence: ["cap"] },
        { evidence: ["edited"] }
      ],
      name: "trespass",
      onlyWhenAsked: true,
      pose: "nervous",
      alertPose: "defensive",
      mood: "웃음이 걷힌다",
      tense: "홍보팀 이름을 낮은 소리로 되묻는다",
      claims: [
        "선미 표시선을 넘은 건 맞아요.",
        "그래도 저장장치를 통째로 넘기긴 어려워요."
      ],
      deflections: {
        "음성": "본사 전달 여부부터 묻는다.",
        "원본": "사무장의 약속을 먼저 요구한다."
      },
      facts: [
        {
          id: "moon.crossed-stern-line",
          text: "선미 제한선 안으로 들어갔어요. 난간이 프레임을 가려서요.",
          topic: "stern"
        }
      ],
      answers: {
        video: "편집본 말고 원본이요? 본사에 어떻게 보고하실 건지 먼저 말씀해 주세요.",
        stern: "선미 끝 작업 구역이요. 선 넘지 말라는 표시는 봤어요.",
        cctv: "선미 끝은 모니터로 안 보이니까 제가 직접 말씀드리는 거예요.",
        accused: "출입 규정 어긴 건 인정해요. 그래도 제 저장장치는 개인 물건이에요."
      }
    },
    {
      unlock: [
        { evidence: ["cap", "promise"] },
        { evidence: ["edited", "promise"] }
      ],
      name: "original",
      pose: "relieved",
      alertPose: "nervous",
      mood: "녹화 화면을 열어 준다",
      tense: "음성을 재생하기 전에 잠시 멈춘다",
      claims: [
        "여기 끊기지 않은 원본이에요.",
        "모습은 찍혔어도 얼굴까지 찍힌 건 아니에요."
      ],
      deflections: {
        "인물 식별": "얼굴 대신 화면에서 읽히는 모양만 설명한다.",
        "협찬": "녹음은 수사에만 써 달라고 한다."
      },
      facts: [
        {
          id: "moon.released-original",
          text: "무편집 원본 드릴게요. 타임코드 00:36에서 멈춰 보세요.",
          topic: "video"
        },
        {
          id: "moon.crossed-bands",
          text: "우현 난간 쪽 등판에 두 줄이 엇갈려요. 원본에서는 X자가 선명해요.",
          topic: "band"
        },
        {
          id: "moon.smoked",
          text: "금연 구역에서 전자담배 피운 소리까지 들어갔어요.",
          topic: "audio"
        },
        {
          id: "moon.criticised-sponsor",
          text: "“배에서 곰팡내 나는데 이걸 무슨 럭셔리 크루즈라고...” 제 목소리예요. 그게 본사로 갈까 봐 잘랐어요.",
          topic: "sponsor"
        }
      ],
      answers: {
        dawn: "돌아와서 이어폰 끼고 들어 봤어요. 영상보다 제 목소리가 먼저 신경 쓰였어요.",
        midnight: "화각을 넓혀 두니까 우현 출입구까지 들어갔어요. 그때는 구석까지 안 봤어요.",
        cctv: "감시 화면이랑 같은 시각에 멈춰 보세요. 제 영상에선 두 줄 사이가 안 뭉개져요."
      }
    }
  ]
};
