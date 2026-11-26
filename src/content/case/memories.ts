import type { CharacterId, MemoryEntry, SourceTag, SpeakerId } from '../../contracts/brain';

interface Observation {
  t: number;
  content: string;
  fact?: string;
  source?: SourceTag;
  speaker?: SpeakerId;
  quote?: string;
}

const observations: Record<CharacterId, Observation[]> = {
  yoon: [
    {
      t: -70,
      content: "302호에 짐을 내려놓고 아버지 대신 따질 계약 조건을 되짚었다."
    },
    {
      t: -23,
      content: "라운지 창가에서 정 선생이 종이컵 두 개를 포개 들고 있는 걸 봤다."
    },
    {
      t: -20,
      content: "참다못해 백 대표에게 끝장을 보겠다고 소리를 질렀다."
    },
    {
      t: -16,
      content: "방으로 돌아와서도 외투를 벗지 않은 채 그대로 앉아 있었다."
    },
    {
      t: 12,
      content: "옆방에서 의자 다리 같은 게 벽에 툭 부딪혔다. 그 뒤엔 엔진 소리뿐이었다."
    },
    {
      t: 44,
      content: "301호 문 앞까지 갔더니 문이 덜 닫혀 있었다.",
      fact: "yoon.at-door"
    },
    {
      t: 45,
      content: "계약서만이라도 찾아야겠어서 문을 밀고 안으로 들어갔다.",
      fact: "yoon.entered-at-0045"
    },
    {
      t: 45,
      content: "안으로 들어서자 협탁 뒤에 백 대표가 쓰러져 있었다.",
      fact: "yoon.saw-body"
    },
    {
      t: 45,
      content: "바닥에 굴러 있는 술병을 보고 취해서 넘어진 사고일 거라 여겼다.",
      fact: "yoon.saw-bottle"
    },
    {
      t: 46,
      content: "누명을 쓰면 병석의 아버지가 혼자 남을까 봐 신고하지 않고 302호로 돌아갔다.",
      fact: "yoon.fled"
    },
    {
      t: 78,
      content: "방에 더 있을 수 없어 라운지로 나왔다. 수군거리는 자리 앞을 말없이 지나쳤다."
    }
  ],
  seo: [
    {
      t: -70,
      content: "303호에서 인계할 결재철 페이지 순서를 다시 맞춰 정리했다."
    },
    {
      t: -22,
      content: "라운지에 나가자 백 대표가 윤 선생과 마주 서 있었다."
    },
    {
      t: -20,
      content: "윤 선생이 끝장을 보겠다고 언성을 높였다. 나는 결재철을 가슴에 안고 한 걸음 물러섰다."
    },
    {
      t: -15,
      content: "객실로 돌아와 서류가 빠진 건 없는지 한 장씩 다시 세어 봤다."
    },
    {
      t: 5,
      content: "301호로 들어가 대표에게 서류 결재를 받았다."
    },
    {
      t: 12,
      content: "대표가 휴대전화로 문자를 보내는 손짓을 봤다. 수신인 이름까지는 보지 못했다.",
      fact: "seo.saw-text"
    },
    {
      t: 12,
      content: "대표가 화물 쪽 사람이 올라올 테니 먼저 자리를 비우라고 했다.",
      fact: "seo.heard-cargo-visitor",
      speaker: "baek",
      quote: "아래층에서 화물 쪽 사람 하나 올라올 거니까 넌 빨리 자리 피해."
    },
    {
      t: 15,
      content: "화장실 문이 닫힌 틈에 서둘러 계약서를 촬영했다.",
      fact: "seo.photographed-contract"
    },
    {
      t: 15,
      content: "찍어 둔 사진 한쪽에 똑바로 세워진 소주병이 함께 잡혔다.",
      fact: "seo.bottle-upright"
    },
    {
      t: 15,
      content: "테이블 위 대표 휴대폰도 사진 프레임 안에 같이 들어왔다.",
      fact: "seo.phone-on-table"
    },
    {
      t: 15,
      content: "그 전화기 옆에 갈색 파우치도 놓여 있었다.",
      fact: "seo.pouch-on-table"
    },
    {
      t: 16,
      content: "303호로 돌아와 사진을 지우지 않고 남기기로 했다. 그간 지시받은 일을 증명할 자료가 필요했다.",
      fact: "seo.whistleblowing"
    },
    {
      t: 71,
      content: "그 시각엔 객실 안에 있었다. 다른 이가 시신을 발견한 시각은 직접 확인하지 못했다."
    }
  ],
  kang: [
    {
      t: -70,
      content: "짐칸 자재 사이에 내 것이 아닌 낯선 공구함이 끼어 있었다. 차량 갑판이 언제 열리는지 정 선생에게 물었다.",
      fact: "kang.coerced"
    },
    {
      t: -62,
      content: "다인실 침상에 누웠다. 작업복은 손 닿는 자리에 내려뒀다."
    },
    {
      t: 0,
      content: "남은 트럭 할부 생각에 일감을 거절하기 어렵다는 답답함이 밀려와 잠이 안 왔다.",
      fact: "kang.left-dorm"
    },
    {
      t: 18,
      content: "휴대전화로 대표가 보낸 호출 문자를 읽었다.",
      fact: "kang.used-stairs",
      speaker: "baek",
      quote: "301호로 올라와. 화물 얘기.",
      source: "message"
    },
    {
      t: 19,
      content: "작업 점퍼를 걸쳐 입고 우현 야외 비상계단을 올랐다.",
      fact: "kang.used-stairs"
    },
    {
      t: 25,
      content: "대표가 인수 각서를 흔들어 보이며 검문에서 걸리면 내가 책임지라고 다그쳤다.",
      fact: "kang.coerced",
      speaker: "baek",
      quote: "제주항 검문에 걸리면 네가 화물에 몰래 끼워 빼돌린 걸로 총대 메라."
    },
    {
      t: 31,
      content: "욱해서 대표를 밀쳤다. 뒤로 넘어지면서 협탁 모서리에 머리를 부딪혔다.",
      fact: "kang.pushed-baek"
    },
    {
      t: 33,
      content: "술 마시다 넘어진 것처럼 보이려고 테이블 위 술병을 바닥에 굴렸다.",
      fact: "kang.staged-bottle"
    },
    {
      t: 35,
      content: "대표의 휴대폰과 가죽 파우치를 챙겨 들고 비상계단으로 빠져나왔다.",
      fact: "kang.hid-pouch"
    },
    {
      t: 36,
      content: "바다로 전화기를 던지자마자 선미 쪽에서 불빛이 비쳤다.",
      fact: "kang.threw-phone"
    },
    {
      t: 38,
      content: "C-2 보관함의 구명조끼를 들어 올리고 그 밑바닥에 파우치를 쑤셔 넣었다.",
      fact: "kang.hid-pouch"
    },
    {
      t: 39,
      content: "다인실 204번 사물함 앞에서 점퍼를 벗고 평상복으로 갈아입었다.",
      fact: "kang.used-stairs"
    },
    {
      t: 70,
      content: "그 시간엔 다인실에 누워 있었다. 누가 시신을 발견하는지는 보지 못했다."
    }
  ],
  moon: [
    {
      t: -70,
      content: "304호에 짐을 풀고 짐벌 수평부터 맞췄다."
    },
    {
      t: -20,
      content: "라운지에서 언성 높아지는 소리가 들렸다. 서류를 안고 있던 사람이 한 발 물러서는 게 눈에 띄었다."
    },
    {
      t: 0,
      content: "밤바다 파도 소리를 담으려고 풍경 컷 순서를 머릿속으로 정리했다."
    },
    {
      t: 24,
      content: "선미로 나갔는데 난간이 자꾸 화면 한가운데를 가로막았다."
    },
    {
      t: 29,
      content: "화각을 잡겠다고 작업 구역 표시선을 넘어가 짐벌을 들어 올렸다.",
      fact: "moon.crossed-stern-line"
    },
    {
      t: 36,
      content: "광각 화면 끝자락에 우현 갑판 쪽이 함께 걸렸다.",
      fact: "moon.released-original"
    },
    {
      t: 36,
      content: "마이크가 켜진 줄도 모르고 그 자리에서 전자담배를 피웠다.",
      fact: "moon.smoked"
    },
    {
      t: 36,
      content: "협찬받은 배의 냄새를 흉본 혼잣말까지 그대로 녹음되고 말았다.",
      fact: "moon.criticised-sponsor"
    },
    {
      t: 42,
      content: "304호로 돌아와 이어폰을 꽂고 방금 찍은 영상을 재생해 봤다."
    },
    {
      t: 44,
      content: "프레임을 멈춰 보니 화면 구석에 반사띠 두 줄이 교차해 보였다.",
      fact: "moon.crossed-bands"
    },
    {
      t: 45,
      content: "원본 파일은 따로 남겨 두고 납품본에서는 그 구간을 잘라 냈다.",
      fact: "moon.released-original"
    },
    {
      t: 75,
      content: "다시 선미로 나왔다. 카메라는 여전히 손에서 놓지 않았다."
    }
  ],
  jung: [
    {
      t: -70,
      content: "출항 전 강 기사가 나를 붙잡고 차량 갑판 개방 시각을 물었다.",
      fact: "jung.kang-asked-deck-time",
      speaker: "kang",
      quote: "차량 갑판은 언제 열립니까?"
    },
    {
      t: -66,
      content: "편의점에서 뜨거운 음료에 컵이 휘지 않도록 종이컵 두 개를 포개 쥐었다."
    },
    {
      t: -24,
      content: "라운지에 들렀더니 윤 선생이 창가 쪽에서 백 대표를 바라보고 있었다."
    },
    {
      t: -20,
      content: "이윽고 두 사람이 땅 문제를 두고 언성을 높이는 소리를 들었다."
    },
    {
      t: 0,
      content: "라운지를 빠져나오면서도 누구 잘못이 먼저인지 함부로 가늠하지 못했다."
    },
    {
      t: 2,
      content: "다인실로 들어왔다. 자는 이들을 깨울세라 발소리를 죽여 걸었다."
    },
    {
      t: 35,
      content: "침상 커튼을 닫고 누워 잠깐 눈을 붙였다. 누가 드나들었는지까지 살필 새는 없었다."
    },
    {
      t: 67,
      content: "편의점으로 나와 커피와 멀미약을 챙겼다."
    },
    {
      t: 68,
      content: "편의점 앞에서 계단참을 오르던 이준에게 손을 들어 보였다. 급히 올라가는 길인지 걸음이 꽤 빨랐다."
    },
    {
      t: 76,
      content: "소식을 듣고 놀란 승객에게 301호 문은 끝까지 밀어야 닫힌다고 일러 줬다.",
      fact: "jung.closer-sticks"
    },
    {
      t: 78,
      content: "소문을 묻는 이들에게 내가 직접 본 일과 남에게 들은 말을 분명히 갈라서 들려주려 했다."
    }
  ],
  lee: [
    {
      t: -70,
      content: "선원 구역에서 출항 전 하역 당직을 마무리했다."
    },
    {
      t: 0,
      content: "자정 정각, 3층 리더기에 당직 카드를 댔다. 짧은 확인음이 울렸다."
    },
    {
      t: 4,
      content: "중앙 계단을 거치지 않고 승무원 전용 뒷계단으로 내려왔다."
    },
    {
      t: 6,
      content: "다리만 잠깐 쉰다는 생각으로 휴게실 의자에 앉았다.",
      fact: "lee.slept-in-lounge"
    },
    {
      t: 30,
      content: "그만 휴게실에서 깜빡 졸아 버렸다. 3층 순찰을 끝내 못 돌았다.",
      fact: "lee.missed-patrol"
    },
    {
      t: 65,
      content: "뒤늦게 깨어나 허둥지둥 뒷계단으로 올라갔다.",
      fact: "lee.slept-in-lounge"
    },
    {
      t: 68,
      content: "2층 계단참을 지나며 편의점 앞 정 갑판장님이 손짓하는 걸 봤다. 걸음을 멈출 겨를 없이 그대로 올라갔다."
    },
    {
      t: 70,
      content: "301호 문에 경고등이 깜빡이고 있어 이상한 마음에 문을 밀었다."
    },
    {
      t: 70,
      content: "협탁 뒤에서 백 대표를 발견하고 즉시 보고했다."
    },
    {
      t: 76,
      content: "복도 단말기 옆에 섰지만, 다음 달 심사가 눈앞에 어른거려 순찰 누락을 끝내 말하지 못했다.",
      fact: "lee.feared-review"
    }
  ]
};

export function initialLedger(id: CharacterId): MemoryEntry[] {
  return observations[id].map((observation, index) => ({
    id: 'seed-' + id + '-' + index,
    t: observation.t,
    source: observation.source ?? 'witnessed',
    speaker: observation.speaker ?? null,
    content: observation.content,
    quote: observation.quote ?? null,
    confidence: 1,
    parentId: null,
    topicIds: [observation.fact ?? 'public']
  }));
}
