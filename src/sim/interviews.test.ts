import { describe, expect, it } from 'vitest';
import type { CharacterId, DialogueBrain, InterrogationRequest, SceneRequest } from '../contracts/brain';
import type { Command, Simulation } from '../contracts/sim';
import { gossipLines } from '../content/case/gossip';
import { cast } from '../content/case/night';
import { subjects } from '../content/case/questions';
import { people, nextStage, stage } from '../content/case/people';
import { createSimulation, loadSimulation } from './index';
import { initial } from './state';
import { addMemory, commitTurn, fallbackScene, memories, schedule } from './encounters';

// Independent semantic anchors catch leaks through paraphrased stage notes as well as exact fact text.
const sealedDetails: Record<string, RegExp> = {
  'yoon.at-door': /문틈으로만|문 앞까지는 갔/,
  'yoon.entered-at-0045': /사십오 분에.*들어|계약서를 찾으러 문을 밀/,
  'yoon.saw-body': /협탁 뒤에 백 대표가 쓰러져 있었/,
  'yoon.saw-bottle': /술병을 보고 사고|병이 굴러 있어서/,
  'yoon.fled': /아버지.*잡혀갈까|신고하지 않고 302/,
  'seo.heard-cargo-visitor': /화물 쪽 사람 하나 올라|화물.*먼저 나가라고/,
  'seo.saw-text': /문자를 보내는 손|문자를 보내셨/,
  'seo.photographed-contract': /이면계약서.{0,8}(찍|촬영)|화장실 문이 닫힌 사이 계약서/,
  'seo.whistleblowing': /내부고발|지시받은 일을 증명할 자료/,
  'seo.bottle-upright': /사진.{0,12}(세워진 소주병|병이 서)/,
  'seo.phone-on-table': /구석의 휴대폰|휴대폰이 사진에/,
  'seo.pouch-on-table': /전화기 옆에 있었다|옆 갈색 가죽 파우치/,
  'lee.missed-patrol': /순찰을 (빼먹|못 돌)/,
  'lee.slept-in-lounge': /휴게실에서 졸|휴게실 의자에서 잠시/,
  'lee.feared-review': /다음 달.{0,10}(심사|전환 평가)/,
  'moon.crossed-stern-line': /제한선 안으로 들어|표시선을 넘/,
  'moon.released-original': /무편집 원본 드릴|끊기지 않은 원본이에요/,
  'moon.crossed-bands': /원본에서는 X자가|반사띠 두 줄이 교차/,
  'moon.smoked': /전자담배.{0,5}피/,
  'moon.criticised-sponsor': /곰팡내|냄새를 흉본/,
  'kang.left-dorm': /안 잔 시간이|다인실 밖에 나왔/,
  'kang.pushed-baek': /멱살을 잡고 밀|대표를 제가 밀/,
  'kang.coerced': /보증금까지 털|검문에서 책임지라/,
  'kang.staged-bottle': /병을 바닥에 굴렸/,
  'kang.threw-phone': /전화기를.{0,18}던졌/,
  'kang.hid-pouch': /파우치를 C-2|C-2 조끼 밑에 넣/,
  'kang.used-stairs': /우현 바깥 계단으로 301|점퍼를 걸치고 우현/,
};

class OfflineWitnesses implements DialogueBrain {
  interviews: InterrogationRequest[] = [];
  async status() { return { mode: 'scripted' as const, provider: 'fixture', model: null }; }
  async interrogate(req: InterrogationRequest) {
    this.interviews.push(req);
    const hint = req.topics.find(t => t.keywords.some(k => req.playerUtterance.includes(k))) ??
      req.topics.find(t => !t.keywords.length)!;
    return {
      speech: hint.scriptedLine, poseState: hint.poseState, revealedFactIds: hint.revealsFactIds,
      detectedProbeIds: [], origin: 'scripted' as const
    };
  }
  async synthesizeScene(req: SceneRequest) {
    const turns = Array.from({ length: req.turnCount }, (_, i) => {
      const actor = req.participants[i % req.participants.length]!;
      return { speaker: actor.character.id, text: actor.scriptedLines[0]!, viaPhone: false };
    });
    return { turns, memories: [], origin: 'scripted' as const };
  }
}

async function send(sim: Simulation, command: Command) {
  const events = await sim.command(command);
  expect(events.some(e => e.type === 'notice' && e.id === 'unavailable'), JSON.stringify(command)).toBe(false);
  return events;
}
async function meet(sim: Simulation, id: CharacterId) {
  const { zone, spot } = sim.snapshot().people[id];
  await send(sim, { type: 'position', zone, spot });
  await send(sim, { type: 'interview', who: id });
}
async function photograph(sim: Simulation, id: string) {
  await send(sim, { type: 'photo', id });
  return sim.snapshot().notebook.entries.at(-1)!.id;
}

describe('authored interviews', () => {
  for (const id of cast) {
    it(id + ' has distinct topics, a default and an unknown answer at every stage', () => {
      for (const [i, record] of people[id].stages.entries()) {
        const view = stage(id, i, 0);
        expect(view.topics.filter(t => t.keywords.length).length).toBeGreaterThanOrEqual(12);
        expect(view.topics.filter(t => !t.keywords.length)).toHaveLength(1);
        expect(view.topics.find(t => t.id === 'unknown')!.scriptedLine).not.toBe(view.topics.at(-1)!.scriptedLine);
        expect(new Set(view.topics.map(t => t.scriptedLine)).size).toBeGreaterThanOrEqual(12);
        expect(record.claims.length).toBeGreaterThanOrEqual(2);
        expect(view.character.mood).not.toBe(stage(id, i, 2).character.mood);
      }
    });
    it(id + ' keeps every later fact and its private observations out of requests', async () => {
      for (const [index, record] of people[id].stages.entries()) {
        const state = initial(7);
        state.stageIndex[id] = index;
        const locked = people[id].stages.slice(index + 1).flatMap(s => s.facts);
        const privateRows = state.ledgers[id].filter(m => locked.some(f => m.topicIds.includes(f.id)));
        const reqs = schedule(state).map(sc => sc.request).filter(sc => sc.participants.some(p => p.character.id === id));
        expect(reqs.length).toBeGreaterThan(0);
        const fixture = new OfflineWitnesses(), sim = loadSimulation(JSON.stringify(state), fixture);
        await meet(sim, id);
        // Put every sealed observation and quotation into player-supplied text as well.
        const guess = privateRows.map(m => m.content + ' ' + (m.quote ?? '')).join(' ') || '승선';
        await send(sim, { type: 'ask', text: guess });
        expect(fixture.interviews[0]!.playerUtterance).toBe(guess);
        const history = sim.snapshot().history.map(({ speaker, text }) => ({ speaker, text }));
        const followup = '  그 말씀을 다시 설명해 주세요.  ';
        await send(sim, { type: 'ask', text: followup });
        expect(fixture.interviews[1]).toMatchObject({ playerUtterance: followup, history });
        addMemory(state, 'jung', {
          speaker: 'purser', source: 'hearsay', content: guess, quote: guess,
          parentId: null, confidence: 1, topicIds: []
        });
        state.now += 2;
        state.scenes = schedule(state);
        const later = state.scenes.find(scene => scene.request.participants.some(p => p.character.id === 'jung'))!;
        const lines: string[] = [];
        for (const mode of ['generated', 'scripted'] as const) {
          const playback = loadSimulation(JSON.stringify(state), fixture);
          const hides = { store: 'store-aisle', lounge: 'booth', dorm: 'dorm-curtain' } as const;
          const zone = later.place.zone as keyof typeof hides;
          await send(playback, { type: 'position', zone, spot: hides[zone] });
          for (let i = 0; i < later.request.turnCount; i++) {
            const events = await playback.command({ type: 'listen', scene: later.id, clarity: 'high' }, mode);
            const heard = events.find(event => event.type === 'observation');
            if (heard) lines.push(heard.text);
            await playback.advance(24, mode);
            if (!playback.snapshot().scenes.some(scene => scene.id === later.id)) break;
          }
        }
        expect(lines.length).toBeGreaterThanOrEqual(4);
        for (const req of [...reqs, ...fixture.interviews.map(({ playerUtterance, history, ...system }) => system), lines]) {
          const json = JSON.stringify(req);
          for (const f of locked) {
            expect(json, id + ' ' + record.name + ' ' + f.id).not.toContain(f.id);
            expect(json).not.toContain(f.text);
            expect(json).not.toMatch(sealedDetails[f.id]!);
          }
          for (const row of privateRows) {
            expect(json).not.toContain(row.content);
            if (row.quote) expect(json).not.toContain(row.quote);
          }
        }
      }
    });
  }

  it.each([
    ['각서랑 공구함이 뭡니까?', 'cargo'],
    ['계약서 찍으셨습니까?', 'video'],
    ['전자담배 피우셨습니까?', 'audio']
  ])('recognizes %s', (utterance, topic) => {
    expect(subjects[topic!]!.keywords.some(keyword => utterance!.includes(keyword))).toBe(true);
  });

  it.each([['jung', /더군/], ['seo', /합니다/], ['kang', /답니다/]] as const)(
    'projects relay topics in the register of %s', (id, ending) => {
      const state = initial(7);
      for (const topicIds of [[], ['pressure'], ['locker']]) {
        const memory = addMemory(state, id, {
          speaker: 'purser', source: 'hearsay', content: '질문', quote: null,
          parentId: null, confidence: 1, topicIds
        });
        expect(memories(state, id, []).find(row => row.id === memory.id)?.content).toMatch(ending);
      }
    }
  );

  it('rejects a proposed link to a memory withheld by its owner', () => {
    const state = initial(7);
    const scene = schedule(state)[0]!;
    const [speaker, listener] = scene.request.participants;
    const parent = speaker!.memories[0]!;
    const script = fallbackScene(scene.request);
    script.memories.push({
      owner: listener!.character.id, speaker: speaker!.character.id, parentId: parent.id,
      afterTurn: 0, topicIds: [], content: parent.content, quote: null, confidence: 1, source: 'hearsay'
    });
    commitTurn(state, scene, script);
    expect(state.ledgers[listener!.character.id].some(row => row.parentId === parent.id)).toBe(false);
  });

  it('supplies a six-turn exchange for every pairing in both moods', () => {
    for (const [i, first] of cast.entries()) {
      for (const second of cast.slice(i + 1)) {
        const pair = [first, second];
        for (const speaker of pair) {
          const calm = gossipLines(speaker, pair, false);
          const guarded = gossipLines(speaker, pair, true);
          expect(new Set(calm).size).toBe(3);
          expect(new Set(guarded).size).toBe(3);
          expect(calm[0]).not.toBe(guarded[0]);
        }
      }
    }
  });

  it('offers every individual fact through a scripted topic at its own boundary', () => {
    const ids = new Set<string>();
    for (const id of cast) {
      for (const [index, record] of people[id].stages.entries()) {
        for (const fact of record.facts) {
          expect(ids.has(fact.id)).toBe(false);
          ids.add(fact.id);
          const view = stage(id, index, 0, subjects[fact.topic]!.question);
          expect(view.revealable).toContainEqual({ id: fact.id, text: fact.text, anchors: fact.anchors });
          expect(view.topics.find(topic => topic.id === fact.topic)?.revealsFactIds).toContain(fact.id);
        }
      }
    }
  });

  it('keeps a guessed confession in dialogue only, including an unscripted answer', async () => {
    const guess = people.kang.stages.at(-1)!.facts[0]!.text;
    async function ask(text: string) {
      const brain = new OfflineWitnesses();
      const record = brain.interrogate.bind(brain);
      brain.interrogate = async request => ({
        ...await record(request),
        speech: '정 선생님 말씀이 제 기억과는 좀 다르네요.',
        revealedFactIds: ['kang.pushed-baek'],
      });
      const sim = createSimulation(7, brain);
      await meet(sim, 'kang');
      await send(sim, { type: 'ask', text });
      const state = JSON.parse(sim.save());
      expect(state.stageIndex.kang).toBe(0);
      expect(state.facts[sim.snapshot().history.at(-1)!.id]).toEqual([]);
      expect(state.ledgers.kang.at(-1).quote).toBe(text);
      await send(sim, { type: 'ask', text: '그 말씀이 무슨 뜻입니까?' });
      expect(brain.interviews[1]!.history).toEqual([
        { speaker: 'purser', text },
        { speaker: 'kang', text: '정 선생님 말씀이 제 기억과는 좀 다르네요.' },
      ]);
      const { playerUtterance, history, ...system } = brain.interviews[0]!;
      expect(playerUtterance).toBe(text);
      return system;
    }
    expect(await ask(guess)).toEqual(await ask('기억나는 게 있습니까?'));
  });

  it('advances one boundary per input and accepts only the relevant proof combinations', () => {
    function at(id: CharacterId, base: number, proof: string[], patient = 0, pressure = false) {
      return nextStage(id, base, proof, patient, pressure);
    }
    expect(at('yoon', 0, [], 1)).toBe(0);
    expect(at('yoon', 0, [], 2)).toBe(1);
    expect(at('yoon', 1, ['closer'], 5, true)).toBe(1);
    expect(at('yoon', 1, ['gap'])).toBe(2);
    expect(at('seo', 0, [], 2)).toBe(1);
    expect(at('seo', 0, [], 0, true)).toBe(1);
    expect(at('seo', 1, [], 5, true)).toBe(1);
    for (const key of ['stain', 'table']) expect(at('seo', 1, [key])).toBe(2);
    const trials: { id: CharacterId; keys: string[]; next: (s: Set<string>, i: number) => boolean }[] = [
      { id: 'lee', keys: ['reader', 'log'], next: s => s.has('reader') && s.has('log') },
      { id: 'moon', keys: ['cap', 'edited', 'promise'], next: (s, i) => (s.has('cap') || s.has('edited')) && (i === 0 || s.has('promise')) },
      {
        id: 'kang', keys: ['original', 'jacket', 'cam2', 'cam3', 'pouch', 'caught', 'manifest', 'openedBox'], next: (s, i) =>
          s.has('pouch') || s.has('caught') || s.has('original') && s.has('manifest') && s.has('openedBox') || s.has('openedBox') && (s.has('cam2') || s.has('cam3')) ||
          i === 0 && (s.has('original') && s.has('jacket') || s.has('cam2') || s.has('cam3'))
      }
    ];
    for (const trial of trials) for (let mask = 0; mask < 2 ** trial.keys.length; mask++) {
      const proof = trial.keys.filter((_, i) => mask & (1 << i));
      for (let i = 0; i < people[trial.id].stages.length - 1; i++)
        expect(at(trial.id, i, proof, 12, true)).toBe(i + Number(trial.next(new Set(proof), i)));
    }
  });

  it('answers Jung on topic and preserves the precise statement source', async () => {
    const brain = new OfflineWitnesses(), sim = createSimulation(2, brain);
    await meet(sim, 'jung');
    await send(sim, { type: 'ask', text: '커피를 누구에게 줬죠?' });
    expect(brain.interviews.at(-1)!.revealable).toEqual([]);
    await send(sim, { type: 'ask', text: '차량 갑판은 언제 엽니까?' });
    expect(brain.interviews.at(-1)!.revealable.map(f => f.id)).toEqual(['jung.kang-asked-deck-time']);
    const answer = sim.snapshot().history.at(-1)!;
    await send(sim, { type: 'underline', id: answer.id });
    expect(sim.snapshot().notebook.entries.at(-1)).toMatchObject({ speaker: 'jung', statementId: answer.id, text: answer.text });
    await send(sim, { type: 'ask', text: '301호 도어클로저요?' });
    expect(brain.interviews.at(-1)!.revealable.map(f => f.id)).toEqual(['jung.closer-sticks']);
    expect(await sim.brainStatus()).toMatchObject({ mode: 'scripted' });
    expect(sim.interactables.find(o => o.id === 'box')?.minutes).toBe(15);
  });

  it('limits the jump-cut concession to the edit until a direct question or the cap', async () => {
    const sim = createSimulation(7, new OfflineWitnesses());
    await meet(sim, 'moon');
    const edited = await photograph(sim, 'edited');
    const conceded = await send(sim, { type: 'present', id: edited });
    expect(conceded.find(event => event.type === 'speech')?.text).toContain('잘라 낸');
    await send(sim, { type: 'ask', text: '타임코드는요?' });
    expect(sim.snapshot().history.at(-1)!.text).not.toMatch(/제한선|넘어갔/);
    await send(sim, { type: 'ask', text: '선미 제한선은요?' });
    expect(sim.snapshot().history.at(-1)!.text).toContain('선미 제한선');
  });

  it('elicits the cargo remark through questions before Seo releases the photo', async () => {
    const brain = new OfflineWitnesses(), sim = createSimulation(5, brain);
    await meet(sim, 'seo');
    await send(sim, { type: 'ask', text: '누구 결재를 받으셨어요?' });
    await send(sim, { type: 'ask', text: '다음 화물 방문 얘기를 들었나요?' });
    const reply = sim.snapshot().history.at(-1)!;
    expect(reply.text).toContain('00:12');
    expect(brain.interviews.at(-1)!.revealable.map(f => f.id)).toContain('seo.heard-cargo-visitor');
    expect(sim.snapshot().possessions).toEqual([]);
    await send(sim, { type: 'ask', text: '사진 내놔요, 솔직히 말하세요.' });
    expect(sim.snapshot().possessions).toEqual([]);
  });

  it('plays route B offline with six distinct answers from every interviewee', async () => {
    const sim = createSimulation(9, new OfflineWitnesses());
    for (const id of cast) {
      await meet(sim, id); const lines = new Set<string>();
      for (const question of ['승선할 땐 어디 계셨어요?', '라운지에서 무슨 일이 있었나요?', '소주병은 보셨나요?', '순찰은 누가 돕니까?', 'CCTV로 확인할 수 있을까요?', '방송을 들으면 어떠세요?']) {
        const events = await send(sim, { type: 'ask', text: question });
        const reply = events.find(e => e.type === 'speech');
        if (reply?.type === 'speech') lines.add(reply.text);
      }
      expect(lines.size, id).toBe(6);
      expect(sim.snapshot().history).toHaveLength(12);
    }
    await meet(sim, 'moon');
    await send(sim, { type: 'present', id: await photograph(sim, 'edited') });
    await send(sim, { type: 'promise' }); await send(sim, { type: 'ask', text: '원본' });
    const original = await photograph(sim, 'original');
    await send(sim, { type: 'position', zone: 'office' });
    while (sim.snapshot().now < 300) await send(sim, { type: 'wait' });
    await send(sim, { type: 'inspect', id: 'manifest' });
    await send(sim, { type: 'position', zone: 'vehicle', spot: 'truck' });
    await send(sim, { type: 'inspect', id: 'box' });
    const box = await photograph(sim, 'box');
    await send(sim, { type: 'position', zone: 'office' });
    await send(sim, {
      type: 'report', report: {
        answers: { victim: 'baek', time: 'window', place: '301', cause: 'impact', culprit: 'kang', removed: 'both', staging: 'drunk', motive: 'threat' },
        evidence: [original, box],
        conduct: { yoon: 'account-4', seo: 'account-1', kang: 'account-5', moon: 'account-2', jung: 'account-0', lee: 'account-3' }
      }
    });
    expect(sim.snapshot().verdict?.ending).toBe('perfect');
  });
});
