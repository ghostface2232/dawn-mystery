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
        calm: "서 비서님, 제 말도 결재철에 들어갑니까?",
        guarded: "또 대표님이 시켰다는 말로 끝내시게요?",
        followup: "그날 서류에 서명한 사람이 누군지는 보셨을 거 아니에요.",
        closing: "도장 얘기가 나오면 저부터 불러 주세요."
      },
      seo: {
        calm: "들은 말이랑 적힌 말은 구분해서 보고하겠습니다.",
        guarded: "제게 따지셔도 아버님 도장 문제는 확인할 수 없습니다.",
        followup: "서명과 결재는 따로 확인해야 합니다. 목소리가 큰 순서로 정할 수는 없습니다.",
        closing: "확인되는 종이만 가지고 얘기하겠습니다."
      }
    }
  },
  {
    voices: {
      yoon: {
        calm: "차에 뭐가 실렸는지는 기사님이 제일 잘 아시겠죠.",
        guarded: "그 사람 밑에서 일하면 다 모른다고만 하나요?",
        followup: "저 땅에 뭘 지을지는 들으셨어요?",
        closing: "그 사람 말이 당신하고 저한테 달랐을 수도 있겠네요."
      },
      kang: {
        calm: "운반하는 사람이 짐 주인은 아닙니다.",
        guarded: "계약 얘기라면 제 이름은 빼십시오.",
        followup: "제 배차표에는 자재 수량만 적힙니다.",
        closing: "땅 얘기가 듣고 싶으면 차보단 사무실 쪽입니다."
      }
    }
  },
  {
    voices: {
      yoon: {
        calm: "카메라, 지금 꺼져 있는 거죠?",
        guarded: "아버지 얘기는 한 컷도 쓰지 마세요.",
        followup: "내가 한 말 앞에 그 사람이 무슨 말을 했는지도 기억해요?",
        closing: "한 토막만 남아서 아버지한테 갈까 봐 그래요."
      },
      moon: {
        calm: "화면 보세요. 지금 녹화 표시는 꺼져 있어요.",
        guarded: "공개하겠다고 한 적 없어요. 여기선 저도 승객이에요.",
        followup: "소리는 들었는데 어느 쪽 표정도 제대로 못 봤어요.",
        closing: "그 설명은 제가 붙일 수 있는 자막이 아니에요."
      }
    }
  },
  {
    voices: {
      yoon: {
        calm: "정 선생님, 라운지에서 제 말 들으셨죠?",
        guarded: "제가 안 한 말까지 돌아다녀요.",
        followup: "끝장을 보겠다고 한 건 맞아요. 그 다음에 누구한테서 들으셨어요?",
        closing: "그 말 한 다음에 제가 어디 갔는지는 다들 모르잖아요."
      },
      jung: {
        calm: "들었지. 마지막 한마디만 떼서 옮기진 않으마.",
        guarded: "그럼 앉아서 바로잡아요. 내가 어디서 들었는지 말할 테니.",
        followup: "그 고함은 누구한테 들은 게 아니라 내 귀로 들었지.",
        closing: "나도 거기까지야. 뒤따라간 건 아니거든."
      }
    }
  },
  {
    voices: {
      yoon: {
        calm: "복도에 서 있으면 다 의심받습니까?",
        guarded: "누가 어느 방 앞에 있었다고 적었어요?",
        followup: "복도에 감시 화면이라도 있으면 돌려 보라고 하고 싶은데.",
        closing: "문이 닫혀 있었는지는 정말 본 사람하고 얘기할게요."
      },
      lee: {
        calm: "손님, 제가 보고한 건 문 상태예요.",
        guarded: "제 눈에 들어온 시간만 적었습니다.",
        followup: "객실 앞에는 카메라 없습니다. 문에 경고등은 있고요.",
        closing: "그 불빛 봤다는 건 제 이름 걸고 말씀드릴 수 있습니다."
      }
    }
  },
  {
    voices: {
      seo: {
        calm: "기사님 배차표와 저희 결재철은 따로 관리합니다.",
        guarded: "서명한 사람이 누구인지는 구분해 주셔야 합니다.",
        followup: "화물 소유자 이름하고 운송인 이름부터 나눠 적어야겠군요.",
        closing: "그렇게 구분해서 사무장님께도 말씀하세요."
      },
      kang: {
        calm: "그건 정확히 좀 써 주십시오.",
        guarded: "서명 얘기는 남들 듣는 데서 하지 마십시오.",
        followup: "한 칸에 쓰면 나중에 제가 다 받은 게 됩니다.",
        closing: "명부에 누가 뭐라고 적었는지 먼저 보십시오."
      }
    }
  },
  {
    voices: {
      seo: {
        calm: "화면에 제 서류가 들어갔나요?",
        guarded: "개인 문서라 공개하시면 곤란합니다.",
        followup: "라운지에서 들은 소리가 어느 시각인지 확인할 수 있겠습니까?",
        closing: "확인 전에는 시각 칸을 비워 두겠습니다."
      },
      moon: {
        calm: "라운지 장면 말씀하세요? 사람보다는 창에 초점을 뒀어요.",
        guarded: "그건 저도 알아요. 파일 달라는 말이 더 곤란하거든요.",
        followup: "들었다는 것하고 녹음 파일이 있다는 건 달라요.",
        closing: "제 영상 시계랑 배 시계가 같다고 단정하진 마세요."
      }
    }
  },
  {
    voices: {
      seo: {
        calm: "몇 시에 들으셨는지부터 말씀해 주세요.",
        guarded: "전해 들은 말에 시각을 붙이면 기록이 달라집니다.",
        followup: "먼저 들은 말과 그 다음에 들은 말 순서는 기억하시죠?",
        closing: "순서가 바뀌면 같은 한마디라도 뜻이 달라집니다."
      },
      jung: {
        calm: "아이고, 내가 수첩은 아니잖아. 순서는 기억해.",
        guarded: "시계 안 본 대목은 빈칸으로 둬요.",
        followup: "커피 건네기 전인지 뒤인지 그런 건 기억나.",
        closing: "그 순서 옆에 누가 한 말인지도 적어 두구려."
      }
    }
  },
  {
    voices: {
      seo: {
        calm: "단말기 시각하고 보고 시각은 따로 적으시죠?",
        guarded: "제 퇴실 시각은 순찰표로 정정하실 수 없어요.",
        followup: "아까 정각이라는 건 단말 표시를 말씀하신 거죠?",
        closing: "목격 시각과 장비 시각은 나눠서 전달하겠습니다."
      },
      lee: {
        calm: "네. 찍은 거하고 발견한 건 다르게 적습니다.",
        guarded: "비서님 결재 기록도 제 근무표는 아니잖습니까.",
        followup: "네. 카드 찍고 나는 소리도 기억합니다.",
        closing: "다만 남의 객실 결재까지 봤다는 말은 아닙니다."
      }
    }
  },
  {
    voices: {
      kang: {
        calm: "그 렌즈, 이쪽 향한 겁니까?",
        guarded: "사람 얼굴 함부로 올리지 마십시오.",
        followup: "카메라 끝에 지나가는 사람도 다 들어갑니까?",
        closing: "누군지 안 보이면 이름도 붙이지 마십시오."
      },
      moon: {
        calm: "지금은 재생 화면 보는 중이에요.",
        guarded: "올리고 싶어도 여기선 영상 업로드가 안 돼요.",
        followup: "광각이면 제가 보는 것보다 양옆이 넓게 들어가요.",
        closing: "얼굴도 없는 컷에 이름을 붙이면 그건 편집한 사람 책임이에요."
      }
    }
  },
  {
    voices: {
      kang: {
        calm: "퇴직하셨는데도 다들 선생님부터 찾네요.",
        guarded: "제 얘기도 그렇게 돌립니까?",
        followup: "예전하고 지금하고 여는 시각이 같습니까?",
        closing: "배 규정이 답답해도 기다려야겠죠."
      },
      jung: {
        calm: "배 안이 갑갑하면 커피 한 잔 들고 아는 얼굴 찾게 돼.",
        guarded: "들은 데까지만 말하지. 자네 생각까지 어떻게 알겠나.",
        followup: "배 묶일 준비가 돼야 차를 내지. 내 시계대로 열진 않아.",
        closing: "자네야 차 걱정이겠지만 우린 사람부터 챙겨야지."
      }
    }
  },
  {
    voices: {
      kang: {
        calm: "방수문 열리면 안내부터 합니까?",
        guarded: "열쇠 하나면 된다던데요.",
        followup: "하역할 때 제가 운전석에 타는 것도 기다려야 합니까?",
        closing: "차부터 빼라는 말 나오면 알려 주십시오."
      },
      lee: {
        calm: "부저 울리고 당직 지시가 내려와야 갑니다.",
        guarded: "그 말 누가 합니까? 운항 중에는 유압으로 막습니다.",
        followup: "허가 떨어지면 제가 먼저 길을 냅니다. 짐 사이로 먼저 들어가면 안 됩니다.",
        closing: "부저하고 방송 듣고 내려오세요."
      }
    }
  },
  {
    voices: {
      moon: {
        calm: "선생님은 화면에 안 잡혀도 어디가 어딘지 아시죠?",
        guarded: "카메라가 다 봤다는 말은 좀 그만 전해 주세요.",
        followup: "그럼 카메라 안 들고 있던 사람 말도 들어봐야겠네요.",
        closing: "소리랑 화면이 꼭 같은 이야기를 하진 않더라고요."
      },
      jung: {
        calm: "내가 이 배에서 삼십 년이야. 그래도 지금 일은 봐야 알지.",
        guarded: "그래, 렌즈 밖은 문 양도 모른다고 하지.",
        followup: "렌즈 뒤에서 누가 말했는지는 화면에 없을 수도 있지.",
        closing: "그래서 나는 말 전할 때 이름을 먼저 묻는 거야."
      }
    }
  },
  {
    voices: {
      moon: {
        calm: "근무복이 불빛 받으면 노출이 확 튀겠어요.",
        guarded: "화면 뭉개진 걸 제 탓 하시면 안 돼요.",
        followup: "저 모니터로 보면 줄 사이 검은 부분이 통째로 날아갈걸요.",
        closing: "입은 사람을 묻기 전에 먼저 무늬부터 봐야겠어요."
      },
      lee: {
        calm: "등에 줄 하나 붙었습니다. 밤에 보이라고요.",
        guarded: "저도요. 번진 줄 하나로 이름 붙이면 곤란합니다.",
        followup: "제 옷은 지금 등만 돌려도 확인됩니다.",
        closing: "번져 보인다는 건 그 화면 얘기지 옷이 바뀐 게 아니잖아요."
      }
    }
  },
  {
    voices: {
      jung: {
        calm: "이 선원, 커피 식기 전에 한 모금 해.",
        guarded: "내가 모르는 새에 규정이 많이 바뀌었나?",
        followup: "당직 때는 식은 커피도 한참 뒤에 마시게 되지.",
        closing: "한 모금 안 마셔도 돼. 손이라도 좀 녹여."
      },
      lee: {
        calm: "감사합니다. 당직 끝나면 마실게요.",
        guarded: "갑판장님, 지금 제 근무 얘기는 나중에 하시죠.",
        followup: "지금은 보고할 게 먼저예요. 따뜻한 건 고맙습니다.",
        closing: "하선하면 컵은 제가 돌려드릴게요."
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
