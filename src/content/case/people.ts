import type { CharacterId, CharacterSheet, Probe, TopicHint } from '../../contracts/brain';
import type { Person } from './people/types';
import { subjects } from './questions';
import { yoon } from './people/yoon';
import { seo } from './people/seo';
import { kang } from './people/kang';
import { moon } from './people/moon';
import { jung } from './people/jung';
import { lee } from './people/lee';

export const people: Record<CharacterId, Person> = { yoon, seo, kang, moon, jung, lee };



export const followups = {
  seo: ['결재', '방문', '화물', '대표', '퇴실', '다음', '12', '지시'],
  yoon: ['문', '복도', '객실', '301', '계약', '동선']
};
export const pressureTerms = ['거짓말', '앞뒤가', '모순', '솔직히', '숨기지'];
export const probes: Probe[] = [
  { id: 'locker', description: '보관함 수색이나 사라진 파우치를 언급한다. 수색할 뜻이 없다는 말도 언급에 포함한다.' },
  { id: 'pressure', description: '진술의 모순이나 책임을 추궁한다. 증언이나 물증을 들어 기존 답을 고수할지 따지는 경우도 포함한다.' }
];

/** Each accepted interaction can advance at most one boundary, including direct decisive proof. */
export function nextStage(id: CharacterId, current: number, shown: string[], patientTurns: number, pressure: boolean) {
  const next = people[id].stages[current + 1];
  const unlocked = next?.unlock?.some(rule => {
    if ('evidence' in rule) return rule.evidence.every(tag => shown.includes(tag));
    if ('relevantQuestions' in rule) return patientTurns >= rule.relevantQuestions;
    return pressure;
  });
  return unlocked ? current + 1 : current;
}

export function stage(id: CharacterId, n: number, alert: number, question?: string) {
  const person = people[id];
  const current = person.stages[n]!;
  const stages = person.stages.slice(0, n + 1);
  const retracted = new Set(stages.flatMap(record => record.retracts ?? []));
  const relevant = (topic: string) =>
    subjects[topic]!.keywords.some(word => question?.toLowerCase().includes(word.toLowerCase()));

  const facts = stages.reverse().flatMap(record => record.facts).filter(fact =>
    !retracted.has(fact.id) && (!(current.onlyWhenAsked || fact.onlyWhenAsked) || relevant(fact.topic))
  );
  const answers: Record<string, string> = { ...person.answers, ...person.relationships };
  for (const fact of [...facts].reverse()) answers[fact.topic] = fact.text;
  Object.assign(answers, current.answers);
  for (const fact of current.facts) {
    if (facts.includes(fact)) answers[fact.topic] = fact.text;
  }
  if (id === 'seo' && n > 0) answers.visitor = answers.cargo!;

  const topics: TopicHint[] = [];
  for (const [key, subject] of Object.entries(subjects)) {
    const line = answers[key];
    if (!line) continue;
    topics.push({
      id: key,
      keywords: subject.keywords,
      scriptedLine: line,
      poseState: alert ? current.alertPose : current.pose,
      revealsFactIds: facts.filter(fact => fact.text === line).map(fact => fact.id)
    });
  }
  const revealable = facts.map(({ id, text, anchors }) => ({ id, text, anchors }));

  const samples = n === 0 ? person.voice.samples : current.claims;
  const account = n === 0 ? [person.openingConcern] : current.claims;
  const relationships = Object.keys(person.relationships).map(key => answers[key]);
  const character: CharacterSheet = {
    id, name: person.name, age: person.age, role: person.role,
    voice: [person.voice.register, person.voice.length, person.voice.habit, ...samples].join(' '),
    publicStory: [person.aboard, ...relationships, ...account].join(' '),
    claims: current.claims, deflections: Object.entries(current.deflections).map(([subject, line]) => subject + ' — ' + line),
    mood: alert ? current.tense : current.mood
  };
  return { character, topics, revealable };
}

/** Representative account used by the headless route fixtures. */
export function privateAccount(id: CharacterId) {
  const last = people[id].stages.at(-1)!;
  return id === 'jung' ? last.claims[0]! : last.facts[0]!.text;
}
