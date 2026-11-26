import { words } from './evidence';
import type { CharacterId } from '../../contracts/brain';

interface GossipVoice {
  calm: string;
  guarded: string;
  followup: string;
  closing: string;
}

interface Exchange {
  voices: Partial<Record<CharacterId, GossipVoice>>;
}

const exchanges: Exchange[] = [
  {
    voices: {
      yoon: {
        calm: "서 비서님, 제가 방금 한 말도 그 결재철에 적어 넣으실 건가요?",
        guarded: "또 대표님 지시였다는 말 한마디로 다 넘어가실 셈이에요?",
        followup: "그날 서류에 대체 누가 도장을 찍었는지, 옆에서 다 보셨을 거 아니에요.",
        closing: "아버지 도장 얘기가 나오면 다른 사람 말고 저부터 부르세요."
      },
      seo: {
        calm: "구두로 들은 말씀과 문서에 남은 기록은 따로 구분해 보고하겠습니다.",
        guarded: "제게 따지셔도 아버님 도장 건은 제가 확인해 드릴 수 없습니다.",
        followup: "서명과 결재는 서류로 따질 문제입니다. 목소리가 크다고 순서가 바뀌진 않습니다.",
        closing: "확인이 끝난 문서만 놓고 말씀드리겠습니다."
      }
    }
  },
  {
    voices: {
      yoon: {
        calm: "트럭에 뭐가 실렸는지는 운전대 잡은 기사님이 제일 잘 아시겠죠.",
        guarded: "그 사람 밑에서 일하는 사람들은 왜 하나같이 모른다고만 합니까?",
        followup: "그 땅에 뭘 올릴 작정이었는지 한마디도 못 들으셨어요?",
        closing: "그 사람이 기사님한테 한 말하고 저한테 한 말이 달랐을 수도 있겠네요."
      },
      kang: {
        calm: "실어 나르는 사람이 짐 주인은 아닙니다.",
        guarded: "계약 얘기라면 제 이름은 빼 주십시오.",
        followup: "제 배차표엔 건축 자재 수량만 적혀 있습니다.",
        closing: "땅 사정이 궁금하시면 트럭이 아니라 사무실 쪽에 물으십시오."
      }
    }
  },
  {
    voices: {
      yoon: {
        calm: "그 카메라, 지금 꺼져 있는 거 맞죠?",
        guarded: "아버지 얘기는 단 한 컷도 영상에 올리지 마세요.",
        followup: "제가 소리 지르기 전에 그 사람이 무슨 말을 했는지도 기억하세요?",
        closing: "앞뒤 잘린 한 토막이 병실에 계신 아버지 귀에 들어갈까 봐 그래요."
      },
      moon: {
        calm: "여기 화면 보세요. 녹화 불 꺼져 있어요.",
        guarded: "누구한테 올리겠다고 한 적 없어요. 지금 여기선 저도 그냥 승객이라고요.",
        followup: "고함 소리는 들었는데, 솔직히 어느 쪽 표정도 제대로는 못 잡았어요.",
        closing: "앞뒤 사정까지 제가 자막으로 달아 드릴 순 없어요."
      }
    }
  },
  {
    voices: {
      yoon: {
        calm: "정 선생님, 라운지에서 제가 한 말 다 들으셨죠?",
        guarded: "제가 하지도 않은 말까지 꼬리를 달고 돌아다니더군요.",
        followup: "끝장을 보겠다고 한 건 맞아요. 그런데 그 뒷얘기는 대체 누구한테 들으신 거예요?",
        closing: "그 말 내뱉고 제가 어디로 갔는지는 다들 보지도 못했잖아요."
      },
      jung: {
        calm: "들었소. 그렇다고 끝에 한마디만 뚝 떼어 옮기진 않겠소.",
        guarded: "그러니 여기 앉아서 바로잡아요. 내가 누구 입에서 들었는지 짚어 줄 테니.",
        followup: "라운지 고함은 남한테 들은 게 아니라 내 두 귀로 들었네.",
        closing: "나도 딱 거기까지여. 뒤를 밟아 본 건 아니거든."
      }
    }
  },
  {
    voices: {
      yoon: {
        calm: "같은 층 복도에 서 있기만 해도 다 의심받는 겁니까?",
        guarded: "보고서에 대체 누가 어느 방문 앞에 있었다고 적으셨어요?",
        followup: "복도에 CCTV라도 있으면 차라리 돌려 보라고 하고 싶네요.",
        closing: "문이 닫혀 있었는지 말았는지는 똑바로 본 사람하고 얘기할게요."
      },
      lee: {
        calm: "손님, 제가 올린 건 사람 얘기가 아니라 객실 문 상태예요.",
        guarded: "전 제 눈으로 확인한 시각만 그대로 적었습니다.",
        followup: "객실 앞 복도엔 카메라 없어요. 대신 문에 경고등은 있고요.",
        closing: "경고등 깜빡이는 거 본 것만큼은 제 이름 걸고 말씀드릴 수 있어요."
      }
    }
  },
  {
    voices: {
      seo: {
        calm: "기사님 배차표와 저희 결재철은 애초에 별도 관리 대상입니다.",
        guarded: "서명란에 누구 이름이 올라갔는지는 분명히 구분해 주셔야 합니다.",
        followup: "화물 소유자와 운송인 명의부터 갈라서 적어야 혼선이 없겠군요.",
        closing: "사무장님께도 그 구분대로 정확히 말씀해 주십시오."
      },
      kang: {
        calm: "그건 좀 정확하게 적어 주십시오.",
        guarded: "서류 얘기는 화주 쪽하고 정리하실 일입니다.",
        followup: "운송인하고 화주 칸이 섞이면 정산이 꼬입니다.",
        closing: "선적 명부에 누가 뭐라고 올려놨는지부터 확인하시죠."
      }
    }
  },
  {
    voices: {
      seo: {
        calm: "혹시 라운지 화면에 제가 들고 있던 서류가 잡혔습니까?",
        guarded: "업무용 비공개 문서라 화면에 노출되면 곤란합니다.",
        followup: "라운지에서 고성이 들린 정확한 시각을 영상으로 확인할 수 있겠습니까?",
        closing: "확인이 끝나기 전에는 보고서 시각 칸을 비워 두겠습니다."
      },
      moon: {
        calm: "라운지 컷 말씀이세요? 사람 말고 창밖 야경에 초점 맞췄어요.",
        guarded: "저도 알아요. 솔직히 파일 넘기란 소리가 저한테도 제일 곤란하거든요.",
        followup: "소리 들었다는 거랑 녹음 파일이 남았다는 건 완전 별개예요.",
        closing: "제 카메라 타임코드랑 배 시계가 딱 맞는다고 장담하진 마세요."
      }
    }
  },
  {
    voices: {
      seo: {
        calm: "몇 시쯤 들으신 말씀인지부터 먼저 알려 주십시오.",
        guarded: "전해 들은 말에 어림 시각을 붙이면 기록 전체가 흔들립니다.",
        followup: "먼저 들으신 말과 나중에 들으신 말의 순서는 기억하고 계시죠?",
        closing: "앞뒤 순서가 바뀌면 같은 한마디도 전혀 다른 뜻이 됩니다."
      },
      jung: {
        calm: "허허, 내가 걸어 다니는 수첩은 아니잖소. 그래도 앞뒤 순서는 안 틀려.",
        guarded: "시계 못 본 대목은 그냥 빈칸으로 비워 둬요.",
        followup: "커피 건네기 전이었나 뒤였나, 그 정도 가름은 아직 또렷하구먼.",
        closing: "순서 옆에 누가 한 말인지도 꼭 이름 붙여 적어 두구려."
      }
    }
  },
  {
    voices: {
      seo: {
        calm: "단말기 태그 시각과 발견 보고 시각은 따로 기록하시는 거죠?",
        guarded: "제 퇴실 시각은 선원 순찰표로 정정하실 수 있는 사안이 아닙니다.",
        followup: "조금 전 정각이라고 하신 건 단말기 표시 기준을 말씀하신 겁니까?",
        closing: "목격 시각과 장비 로그는 분리해서 전달하겠습니다."
      },
      lee: {
        calm: "네, 카드 찍은 시각이랑 문 발견한 시각은 당연히 따로 적습니다.",
        guarded: "비서님 결재 시각도 제 근무표에 넣는 게 아니잖아요.",
        followup: "네, 맞아요. 리더기 삑 소리 난 것까지 또렷이 기억합니다.",
        closing: "그렇다고 남의 방 결재하는 것까지 제가 들여다봤다는 얘긴 아니에요."
      }
    }
  },
  {
    voices: {
      kang: {
        calm: "그 렌즈, 이쪽 겨눈 겁니까?",
        guarded: "남의 얼굴 함부로 찍어 올리지 마십시오.",
        followup: "화물차나 짐칸까지 같이 찍히는 건 반갑지 않습니다.",
        closing: "얼굴이나 차량 번호가 잡히지 않게만 해 주십시오."
      },
      moon: {
        calm: "아니에요, 방금 찍은 컷 재생해 보는 중이에요.",
        guarded: "올리고 싶어도 바다 한가운데라 업로드 자체가 안 돼요.",
        followup: "광각 렌즈는 눈으로 보는 것보다 양옆 화각이 훨씬 넓게 잡히긴 해요.",
        closing: "얼굴도 안 나온 컷에 사람 이름 붙이면 그건 편집자가 책임질 일이죠."
      }
    }
  },
  {
    voices: {
      kang: {
        calm: "퇴직하셨는데도 다들 선생님부터 찾더군요.",
        guarded: "제 얘기도 그렇게 배 안에 돌리십니까?",
        followup: "예전이나 지금이나 차량 갑판 여는 시각은 똑같습니까?",
        closing: "배 규정이 답답해도 문 열릴 때까지 기다려야죠."
      },
      jung: {
        calm: "밤바다에 갇혀 갑갑하면 커피 한 잔 쥐고 아는 얼굴 찾게 되는 법이여.",
        guarded: "귀로 들은 데까지만 옮기지. 자네 속내까지 내가 어찌 알겠나.",
        followup: "부두에 배 댈 준비가 돼야 문을 열지. 내 시계대로 여는 게 아니여.",
        closing: "자네야 차 걱정이 먼저겠지만, 배에선 사람부터 챙기는 게 순서지."
      }
    }
  },
  {
    voices: {
      kang: {
        calm: "방수문 열리면 안내부터 나옵니까?",
        guarded: "입항 준비 전엔 차 상태만 잠깐 보러 내려가는 것도 안 됩니까?",
        followup: "하역할 때 운전석에 타는 것도 지시 떨어질 때까지 기다려야 합니까?",
        closing: "차부터 빼라는 말 나오면 바로 알려 주십시오."
      },
      lee: {
        calm: "유압 부저 울리고 당직 지시 떨어져야 내려가실 수 있어요.",
        guarded: "대체 누가 그런 헛소리를 합니까? 운항 중엔 유압으로 막아 둬서 절대 못 열어요.",
        followup: "개방 허가 떨어지면 제가 먼저 통로 확보합니다. 짐 사이로 먼저 들어가시면 안 돼요.",
        closing: "부저 소리랑 선내 방송 듣고 천천히 내려오십시오."
      }
    }
  },
  {
    voices: {
      moon: {
        calm: "선생님은 카메라에 안 잡혀도 배 어디가 어딘지 다 꿰고 계시죠?",
        guarded: "제 카메라가 다 찍었다는 소문은 좀 그만 퍼뜨려 주세요.",
        followup: "그럼 렌즈 안 들고 있던 분들 얘기도 같이 들어 봐야겠네요.",
        closing: "화면이랑 현장음이 꼭 같은 얘기를 하는 건 아니더라고요."
      },
      jung: {
        calm: "내가 이 배에서만 삼십 년을 굴렀네. 그래도 오늘 밤 일은 봐야 알지.",
        guarded: "그래, 렌즈 바깥은 문 양도 모른다고 똑똑히 전해 두지.",
        followup: "카메라 등 뒤에서 누가 뭐라 했는지는 화면에 안 남을 수도 있는 거여.",
        closing: "그래서 내가 말 옮길 때마다 누구 입에서 나온 건지부터 묻는 거지."
      }
    }
  },
  {
    voices: {
      moon: {
        calm: "근무복 반사띠, 어두운 데서 불빛 받으면 노출이 확 날아가겠어요.",
        guarded: "어두운 갑판에서 찍으면 반사광 때문에 화면이 하얗게 날아가곤 해요.",
        followup: "밤에는 조끼나 근무복 반사띠만 번쩍 떠서 실루엣이 뭉개지거든요.",
        closing: "그래서 야간 촬영할 땐 노출부터 확 낮춰 두고 찍어요."
      },
      lee: {
        calm: "제 근무복 등엔 가로로 줄 하나예요. 밤에 잘 보이라고 붙인 거거든요.",
        guarded: "밤에 잘 보이라고 붙인 건데, 어두울 땐 빛만 번쩍 보일 때가 많죠.",
        followup: "제 옷은 지금 바로 등 돌려 보여 드려도 확인됩니다.",
        closing: "저도 밤 당직 설 땐 가로 한 줄짜리 근무복부터 챙겨 입습니다."
      }
    }
  },
  {
    voices: {
      jung: {
        calm: "이 선원, 커피 식기 전에 한 모금 목 좀 축여.",
        guarded: "내가 배 내린 새에 당직 규정이 그리 많이 바뀌었나?",
        followup: "새벽 당직 서다 보면 식어 빠진 커피도 한참 뒤에야 마시게 되지.",
        closing: "마실 틈 없으면 놔둬도 돼. 종이컵 쥐고 손이라도 좀 녹이소."
      },
      lee: {
        calm: "감사합니다, 갑판장님. 당직 정리되면 바로 마실게요.",
        guarded: "갑판장님, 제 근무 얘기는 지금 말고 나중에 하시죠.",
        followup: "지금은 보고 올릴 게 먼저라서요. 따뜻한 건 정말 감사합니다.",
        closing: "다 마시고 빈 컵은 제가 치워 놓겠습니다. 감사합니다, 갑판장님."
      }
    }
  }
];

export function gossipLines(id: CharacterId, partners: CharacterId[], guarded: boolean) {
  const voices = partners.filter(other => other !== id).flatMap(other => {
    const voice = exchanges.find(pair => pair.voices[id] && pair.voices[other])?.voices[id];
    return voice ? [voice] : [];
  });
  return [
    ...voices.map(voice => guarded ? voice.guarded : voice.calm),
    ...voices.map(voice => voice.followup),
    ...voices.map(voice => voice.closing)
  ];
}

const relayLines = {
  jung: ['사무장이 그날 밤 행적을 묻고 다닌다더군.', '사무장이 말이 앞뒤가 맞는지 따져 물었다더군.', '사무장이 보관함 쪽을 살핀다더군.'],
  kang: ['사무장이 행적을 묻고 다닌답니다.', '사무장이 진술을 따져 물었답니다.', '사무장이 보관함을 살핀답니다.'],
  seo: ['사무장님이 당시 행적을 확인 중이라고 합니다.', '사무장님이 진술의 모순을 지적하셨다고 합니다.', '사무장님이 보관함 주변을 확인 중이라고 합니다.'],
};

export function rumorLine(speaker: CharacterId, topics: string[]) {
  const lines = speaker === 'jung' || speaker === 'kang' || speaker === 'seo' ? relayLines[speaker] :
    [words.interviewRumor, words.pressureRumor, words.locker];
  return lines[topics.includes('locker') ? 2 : topics.includes('pressure') ? 1 : 0]!;
}
