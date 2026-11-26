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
      content: "302호에 짐을 놓고 아버지 대신 확인할 계약 조건을 되짚었다."
    },
    {
      t: -23,
      content: "라운지 창가에서 보니 정 선생이 종이컵 두 개를 포개 들고 있었다."
    },
    {
      t: -20,
      content: "백 대표에게 끝장을 보겠다고 소리를 질렀다."
    },
    {
      t: -16,
      content: "방에 돌아와 외투를 벗지 않은 채 앉았다."
    },
    {
      t: 12,
      content: "옆방 소리는 났지만 벽 너머 말뜻은 알아듣지 못했다."
    },
    {
      t: 44,
      content: "301호 앞에서 덜 닫힌 문을 봤다.",
      fact: "yoon.at-door"
    },
    {
      t: 45,
      content: "계약서를 찾으러 문을 밀고 들어갔다.",
      fact: "yoon.entered-at-0045"
    },
    {
      t: 45,
      content: "협탁 뒤에 백 대표가 쓰러져 있었다.",
      fact: "yoon.saw-body"
    },
    {
      t: 45,
      content: "바닥에 굴러간 술병을 보고 사고일 거라고 생각했다.",
      fact: "yoon.saw-bottle"
    },
    {
      t: 46,
      content: "아버지가 혼자 남을까 봐 신고하지 않고 302호로 돌아갔다.",
      fact: "yoon.fled"
    },
    {
      t: 78,
      content: "라운지로 돌아왔다. 떠들던 자리 앞을 그냥 지나쳤다."
    }
  ],
  seo: [
    {
      t: -70,
      content: "303호에서 결재철 페이지 순서를 맞췄다."
    },
    {
      t: -22,
      content: "라운지에 나오니 백 대표가 윤 선생과 마주 서 있었다."
    },
    {
      t: -20,
      content: "윤 선생이 끝장을 보겠다고 했다. 결재철을 가슴에 안고 한 걸음 물러섰다."
    },
    {
      t: -15,
      content: "객실로 돌아와 서류가 빠지지 않았는지 다시 셌다."
    },
    {
      t: 5,
      content: "대표가 301호에서 결재를 받았다."
    },
    {
      t: 12,
      content: "대표가 문자를 보내는 손을 봤다. 수신인 이름은 보지 못했다.",
      fact: "seo.saw-text"
    },
    {
      t: 12,
      content: "화물 쪽 사람이 올라오니 먼저 나가라고 했다.",
      fact: "seo.heard-cargo-visitor",
      speaker: "baek",
      quote: "아래층에서 화물 쪽 사람 하나 올라올 거니까 넌 빨리 자리 피해."
    },
    {
      t: 15,
      content: "화장실 문이 닫힌 사이 계약서를 촬영했다.",
      fact: "seo.photographed-contract"
    },
    {
      t: 15,
      content: "사진 한쪽에 세워진 소주병이 남았다.",
      fact: "seo.bottle-upright"
    },
    {
      t: 15,
      content: "대표 휴대폰이 사진에 같이 들어왔다.",
      fact: "seo.phone-on-table"
    },
    {
      t: 15,
      content: "갈색 파우치가 전화기 옆에 있었다.",
      fact: "seo.pouch-on-table"
    },
    {
      t: 16,
      content: "303호에서 사진을 지우지 않기로 했다. 지시받은 일을 증명할 자료가 필요했다.",
      fact: "seo.whistleblowing"
    },
    {
      t: 71,
      content: "객실에 있었다. 다른 사람의 발견 시각을 직접 확인할 수 없었다."
    }
  ],
  kang: [
    {
      t: -70,
      content: "짐 사이에 낯선 공구함이 있었다. 갑판이 열리는 시각을 정 선생에게 물었다.",
      fact: "kang.coerced"
    },
    {
      t: -62,
      content: "다인실 침상에 누웠다. 작업복을 손 닿는 쪽에 뒀다."
    },
    {
      t: 0,
      content: "트럭 할부가 남아 일감을 거절하기 어렵다는 생각에 잠이 안 왔다.",
      fact: "kang.left-dorm"
    },
    {
      t: 18,
      content: "대표의 호출 문자를 읽었다.",
      fact: "kang.used-stairs",
      speaker: "baek",
      quote: "301호로 올라와. 화물 얘기.",
      source: "message"
    },
    {
      t: 19,
      content: "점퍼를 걸치고 우현 야외 비상계단을 올랐다.",
      fact: "kang.used-stairs"
    },
    {
      t: 25,
      content: "대표가 인수 각서를 보이며 검문에서 책임지라고 했다.",
      fact: "kang.coerced",
      speaker: "baek",
      quote: "제주항 검문에 걸리면 네가 화물에 몰래 끼워 빼돌린 걸로 총대 메라."
    },
    {
      t: 31,
      content: "대표를 밀었다. 협탁 모서리에 머리를 부딪혔다.",
      fact: "kang.pushed-baek"
    },
    {
      t: 33,
      content: "술병을 바닥에 굴렸다.",
      fact: "kang.staged-bottle"
    },
    {
      t: 35,
      content: "휴대폰과 파우치를 들고 비상계단으로 나왔다.",
      fact: "kang.hid-pouch"
    },
    {
      t: 36,
      content: "전화기를 던지자 선미 쪽에 불빛이 보였다.",
      fact: "kang.threw-phone"
    },
    {
      t: 38,
      content: "조끼를 들어 파우치를 C-2 밑에 넣었다.",
      fact: "kang.hid-pouch"
    },
    {
      t: 39,
      content: "204번 사물함 앞에서 평상복으로 갈아입었다.",
      fact: "kang.used-stairs"
    },
    {
      t: 70,
      content: "다인실에 있었다. 누가 시신을 발견하는지는 보지 못했다."
    }
  ],
  moon: [
    {
      t: -70,
      content: "304호에서 짐벌 수평을 맞췄다."
    },
    {
      t: -20,
      content: "라운지에서 큰 목소리가 들렸다. 서류 든 사람이 한 발 물러났다."
    },
    {
      t: 0,
      content: "파도 소리를 담으려고 풍경 컷 순서를 정했다."
    },
    {
      t: 24,
      content: "선미에 나갔다. 난간이 화면 한가운데 걸렸다."
    },
    {
      t: 29,
      content: "작업 구역 표시선을 넘어 짐벌을 들었다.",
      fact: "moon.crossed-stern-line"
    },
    {
      t: 36,
      content: "광각 화면 끝에 우현 갑판이 걸렸다.",
      fact: "moon.released-original"
    },
    {
      t: 36,
      content: "마이크를 끄지 않고 전자담배를 피웠다.",
      fact: "moon.smoked"
    },
    {
      t: 36,
      content: "협찬받은 배의 냄새를 흉본 말이 녹음됐다.",
      fact: "moon.criticised-sponsor"
    },
    {
      t: 42,
      content: "304호로 돌아와 이어폰을 끼고 재생했다."
    },
    {
      t: 44,
      content: "프레임을 멈추니 반사띠 두 줄이 교차했다.",
      fact: "moon.crossed-bands"
    },
    {
      t: 45,
      content: "원본은 남기고 납품본에서 그 구간을 잘랐다.",
      fact: "moon.released-original"
    },
    {
      t: 75,
      content: "선미로 돌아왔다. 카메라는 손에서 놓지 않았다."
    }
  ],
  jung: [
    {
      t: -70,
      content: "강 기사가 차량 갑판 개방 시각을 물었다.",
      fact: "jung.kang-asked-deck-time",
      speaker: "kang",
      quote: "차량 갑판은 언제 열립니까?"
    },
    {
      t: -66,
      content: "편의점에서 뜨거운 컵이 휘지 않게 종이컵 두 개를 포갰다."
    },
    {
      t: -24,
      content: "라운지에 갔다. 윤 선생이 창가에서 대표 쪽을 보고 있었다."
    },
    {
      t: -20,
      content: "두 사람이 땅 문제로 언성을 높이는 걸 들었다."
    },
    {
      t: 0,
      content: "라운지를 떠날 때도 누가 먼저 잘못한 건지 판단하지 못했다."
    },
    {
      t: 2,
      content: "다인실로 들어왔다. 자는 사람 깨울까 봐 발을 끌지 않았다."
    },
    {
      t: 35,
      content: "침상에 누워 있었다. 선미 쪽에서 난 소리를 여기서 구분할 수는 없다."
    },
    {
      t: 67,
      content: "편의점에서 커피와 멀미약을 챙겼다."
    },
    {
      t: 67,
      content: "승객에게 301호 문은 끝까지 밀어야 한다고 일러 줬다.",
      fact: "jung.closer-sticks"
    },
    {
      t: 68,
      content: "편의점 앞에서 계단참의 이준에게 손을 들었다. 올라가는 길인지 발이 빨랐다."
    },
    {
      t: 78,
      content: "소문을 묻는 이들에게 직접 본 것과 전해 들은 것을 나눠 말하려 했다."
    }
  ],
  lee: [
    {
      t: -70,
      content: "선원 구역에서 하역 당직을 마무리했다."
    },
    {
      t: 0,
      content: "3층 리더기에 카드를 댔다. 짧은 확인음이 났다."
    },
    {
      t: 4,
      content: "승무원 뒷계단을 이용했다. 중앙 계단을 통과하지 않았다."
    },
    {
      t: 6,
      content: "휴게실 의자에서 잠시 쉬려 했다.",
      fact: "lee.slept-in-lounge"
    },
    {
      t: 30,
      content: "휴게실에서 졸았다. 3층 순찰을 못 돌았다.",
      fact: "lee.missed-patrol"
    },
    {
      t: 65,
      content: "뒤늦게 일어나 뒷계단으로 올라갔다.",
      fact: "lee.slept-in-lounge"
    },
    {
      t: 68,
      content: "2층 계단참에서 편의점 앞 정 갑판장님이 손을 드는 걸 봤다. 걸음을 멈추지 않고 올라갔다."
    },
    {
      t: 70,
      content: "301호 문에 경고등이 깜빡여 문을 밀었다."
    },
    {
      t: 70,
      content: "협탁 뒤에서 백 대표를 발견해 보고했다."
    },
    {
      t: 76,
      content: "복도 단말기 옆에 섰다. 다음 달 심사가 생각나 누락을 말하지 못했다.",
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
