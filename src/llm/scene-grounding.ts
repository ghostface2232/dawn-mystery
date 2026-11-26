import type { SceneRequest, SceneTurn } from '../contracts/brain';

const clock = /\d{1,2}:\d{2}|(?:\d+|열두|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열한|열|반)\s*시(?:\s*(?:\d+|[일이삼사오육칠팔구십]+)\s*분|\s*반)?|(?:\d+|[일이삼사오육칠팔구십]+)\s*분(?=에|쯤|경|무렵|입니다|\s|[.!?]|$)|자정/g;
// Case identifiers may appear without particles, including in short answers.
const details = /\d+\s*(?:층|호)|[A-Z]-\d+|다인실|휴게실|복도|사무실|라운지|갑판|선미|우현|난간|계단|화장실|매점|선실|조타실|기관실|창고|객실|리더기|카드|단말기|파우치|보관함|구명조끼|휴대폰|전화기|소주병|술병|계약서|공구함|장부|열쇠|렌즈캡|카메라|점퍼|반사띠|칼|망치|권총/g;

// Object and location particles also expose nouns outside the authored case vocabulary.
const nounWithParticle = /(?:^|[\s,])([가-힣A-Za-z0-9-]+?)(?:에서|으로|에게서|에|을|를)(?=\s|[.!?,]|$)/g;
const conversationalNouns = new Set(['그때', '그곳', '거기', '여기', '그쪽', '사실', '말', '저', '제', '이야기', '얘기', '기억']);

export function groundedTurns(turns: SceneTurn[], request: SceneRequest) {
  let previousTime: string | undefined;
  for (const turn of turns) {
    const speaker = request.participants.find(person => person.character.id === turn.speaker);
    if (!speaker) return false;
    const accounts = [
      ...speaker.character.claims,
      ...speaker.memories.filter(memory => speaker.inclinedToShare.includes(memory.id))
        .map(memory => memory.content + ' ' + (memory.quote ?? '')),
    ].map(account => account.replace(/\s+/g, ''));
    const times: string[] = turn.text.match(clock) ?? [];
    if (/그때|그\s*시각|그\s*시간/.test(turn.text) && previousTime) times.push(previousTime);
    const nouns = Array.from(turn.text.matchAll(nounWithParticle), match => match[1]!)
      .filter(noun => !conversationalNouns.has(noun));
    const terms = [...times, ...nouns, ...(turn.text.match(details) ?? [])];
    if (terms.length && !accounts.some(account =>
      terms.every(term => account.includes(term.replace(/\s+/g, ''))))) return false;
    previousTime = times.at(-1) ?? previousTime;
  }
  return true;
}
