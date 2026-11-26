import type { CharacterId, DialogueBrain, InterrogationRequest } from '../contracts/brain';
import type { Command, Event, Simulation, Snapshot } from '../contracts/sim';
import { objects, exhibits, words, reportFields, reportSlots } from '../content/case/evidence';
import { cast } from '../content/case/night';
import { followups, people, pressureTerms, probes, nextStage, stage } from '../content/case/people';
import { safeQuestion } from '../content/case/questions';
import { room, ship } from '../content/case/ship';
import { addMemory, bindRumors, commitTurn, fallbackScene, memories, move, schedule, sees } from './encounters';
import { judge } from './report';
import { initial, place, entry, perPerson, voyage, type State, type Scene } from './state';
export function createSimulation(seed: number, brain: DialogueBrain): Simulation {
  if (!Number.isSafeInteger(seed)) throw new RangeError('seed');
  return engine(initial(seed), brain, true);
}
export function loadSimulation(json: string, brain: DialogueBrain): Simulation {
  const s: State = JSON.parse(json);
  if (![1, 2].includes(s.version) || !Number.isFinite(s.now) || s.now < 80 || s.now > 360) throw new Error('Invalid voyage save');
  // Original saves stored only the evidence that had been shown.
  s.stageIndex ??= perPerson(id => {
    const middle = nextStage(id, 0, s.shown[id], 0, false);
    return nextStage(id, middle, s.shown[id], 0, false);
  });
  if (s.version === 1) migrateLegacyEvidence(s);
  return engine(s, brain, false);
}

function migrateLegacyEvidence(s: State) {
  s.version = 2;
  for (const item of s.notebook.entries) {
    if (s.proof[item.id]?.includes('box') && item.text === exhibits.openedBox) {
      s.proof[item.id] = s.proof[item.id]!.map(tag => tag === 'box' ? 'openedBox' : tag);
    }
  }
  for (const scene of s.scenes) {
    if (!scene.script) continue;
    // Older saves may already have a raw player quotation bound to an unplayed line.
    for (const turn of scene.script.turns.slice(scene.played)) {
      const speaker = scene.request.participants.find(participant => participant.character.id === turn.speaker);
      for (const id of speaker?.inclinedToShare ?? []) {
        const raw = s.ledgers[turn.speaker].find(memory => memory.id === id)?.content;
        const projected = speaker?.memories.find(memory => memory.id === id)?.content;
        if (raw && projected && raw !== projected && !projected.includes(raw)) {
          turn.text = turn.text.replaceAll(raw, projected);
        }
      }
    }
  }
  if (s.shown.kang.includes('box')) {
    const awake = nextStage('kang', 0, s.shown.kang, 0, false);
    s.stageIndex.kang = Math.min(s.stageIndex.kang, nextStage('kang', awake, s.shown.kang, 0, false));
  }
}
function engine(s: State, brain: DialogueBrain, fresh: boolean): Simulation {
  const pending = new Set<string>();
  let playback: 'generated' | 'scripted' = 'generated';
  function scriptFor(scene: Scene) {
    if (!scene.script || playback === 'scripted' && scene.played === 0 && scene.heardTurn === undefined) {
      scene.script = bindRumors(scene.request, fallbackScene(scene.request));
      pending.delete(scene.id);
    }
    return scene.script;
  }
  function prepare(scene: Scene) {
    if (scene.script) return;
    pending.add(scene.id);
    void brain.synthesizeScene(structuredClone(scene.request)).then(script => {
      if (pending.delete(scene.id)) scene.script = bindRumors(scene.request, structuredClone(script));
    }, () => pending.delete(scene.id));
  }
  if (fresh) s.scenes = schedule(s);
  s.scenes.forEach(prepare);
  const player = () => place(s, 'purser');
  const ok = (id: string, text: string): Event => ({
    type: 'notice',
    id,
    text
  });
  const denied = () => [ok('unavailable', words.unavailable)];
  const stopScene = (id: CharacterId) => {
    s.scenes = s.scenes.filter(sc => !sc.request.participants.some(p => p.character.id === id));
  };
  function expose(id: string, text: string, events: Event[]) {
    s.displays[id] = player();
    events.push({
      type: 'inspection',
      id,
      text
    });
  }
  function trip(events: Event[]) {
    const plan = s.trip;
    if (!plan || s.held.kang || s.interview === 'kang') return;
    stopScene('kang');
    if (plan.step === 0) {
      move(s, 'kang', 'dorm');
      plan.step++;
      plan.at = s.now + 2;
      return;
    }
    if (plan.step === 1) {
      move(s, 'kang', 'landing');
    }
    if (plan.step === 2) move(s, 'kang', 'landing', 'C-2', words.retrieve);
    if (plan.step <= 2 && sees(s, 'kang')) {
      move(s, 'kang', 'store', 'vending', words.buy);
      s.trip = {
        ...plan,
        step: 5,
        at: s.now + 2
      };
      return;
    }
    if (plan.step === 1) s.cam2.push(s.now);
    if (plan.step === 2) {
      if (s.pouch !== 'C-2') {
        s.trip = null;
        return;
      }
      s.disturbed = true;
      s.pouch = 'carried';
      const p = player(),
        hidden = p.zone === 'landing' && room('landing').spots.find(x => x.id === p.spot)?.concealedFrom.includes('C-2');
      if ((hidden || p.zone === 'landing' && s.vision.kang === false) && s.watching) {
        s.pouch = 'recovered';
        s.trip = null;
        s.held.kang = 'escort';
        s.available.push('pouch');
        entry(s, 'record', exhibits.caught!, ['caught']);
        expose('pouch', exhibits.pouch!, events);
        return;
      }
    }
    if (plan.step === 3) {
      if (plan.reason === 'opening') {
        move(s, 'kang', 'vehicle', 'truck', words.searchTruck);
        s.truckOpened = true;
        s.trip = null;
        return;
      }
      move(s, 'kang', 'passage-starboard', 'passage-starboard', words.dispose);
    }
    if (plan.step >= 3 && plan.step <= 4 && sees(s, 'kang') && s.pouch === 'carried') {
      move(s, 'kang', 'landing', 'C-2', words.retrieve);
      s.pouch = 'C-2';
      move(s, 'kang', 'store', 'vending', words.buy);
      s.trip = { ...plan, step: 5, at: s.now + 2 };
      return;
    }
    if (plan.step === 3) s.cam3.push(s.now);
    if (plan.step === 4) s.pouch = 'overboard';
    if (plan.step >= 4) {
      move(s, 'kang', 'dorm');
      s.trip = null;
      return;
    }
    plan.step++;
    plan.at = s.now + 2;
  }
  async function elapse(minutes: number, waiting = false): Promise<Event[]> {
    if (!Number.isFinite(minutes) || minutes < 0) throw new RangeError('time');
    const end = Math.min(360, (Math.round(s.now * 60_000_000) + Math.round(minutes * 60_000_000)) / 60_000_000),
      events: Event[] = [];
    while (s.now < end && !s.verdict) {
      const due = s.trip && s.trip.at > s.now ? s.trip.at : end;
      s.now = Math.min(Math.floor(s.now) + 1, due, end);
      if (s.now === 360) {
        s.verdict = {
          ending: 'timeout',
          part1: false,
          part2: false
        };
        events.push({
          type: 'ending',
          verdict: s.verdict
        });
        break;
      }
      if (s.now === 300) {
        events.push(ok('opened', words.opened));
        if (!s.trip && s.pouch === 'C-2' && !s.alerted) s.trip = {
          step: 0,
          at: 300,
          reason: 'opening'
        };
      }
      if (s.trip && s.now >= s.trip.at) trip(events);
      for (const sc of [...s.scenes]) {
        if (s.now < sc.request.now + 2 * (sc.played + 1)) continue;
        const script = scriptFor(sc);
        if (sc.played < script.turns.length) commitTurn(s, sc, script);
        if (sc.played >= script.turns.length) s.scenes = s.scenes.filter(x => x !== sc);
      }
      if (s.now % 30 === 0) {
        s.scenes = schedule(s);
        s.scenes.forEach(prepare);
        await Promise.resolve();
      }
      if (waiting && (s.cam2.at(-1) === s.now || s.cam3.at(-1) === s.now || s.now % 30 === 0 && s.scenes.some(sc => room(sc.place.zone).spots.find(x => x.id === sc.place.spot)?.camera))) {
        const camera = s.cam3.at(-1) === s.now ? 3 : s.cam2.at(-1) === s.now ? 2 : s.scenes.map(sc => room(sc.place.zone).spots.find(x => x.id === sc.place.spot)?.camera).find(Boolean);
        events.push({ type: 'notice', id: 'movement', text: words.movement, camera });
        break;
      }
    }
    return events;
  }
  function dialogueView(id: CharacterId, text: string): InterrogationRequest {
    const view = stage(id, s.stageIndex[id], s.alert[id], text);
    const open = cast.every(who => s.stageIndex[who] === people[who].stages.length - 1);
    const safe = open ? text : safeQuestion(text);
    const allowedLines = new Set([...view.character.claims, ...view.topics.map(h => h.scriptedLine)]);
    return {
      ...view,
      now: s.now,
      place: room(player().zone).label,
      memories: memories(s, id, view.revealable.map(f => f.id)),
      history: s.statements.slice(s.startTurn).map(row => ({
        speaker: row.speaker,
        text: open || allowedLines.has(row.text) ? row.text : row.speaker === 'purser' ? safeQuestion(row.text) : view.revealable.find(f => s.facts[row.id]?.includes(f.id))?.text ?? view.character.claims[0]!
      })),
      playerUtterance: safe,
      probes,
      commonRules: words.rules,
      presented: s.shown[id].filter(key => key !== 'promise').map(key => {
        const obj = objects.find(o => o.id === key);
        return {
          id: key,
          label: obj?.label ?? words.evidenceShown,
          description: open ? obj?.description ?? exhibits[key] ?? words.normal : words.evidenceShown
        };
      })
    };
  }

  function acknowledgeEvidence(id: CharacterId, events: Event[]) {
    const previousStage = s.stageIndex[id];
    const reached = nextStage(id, previousStage, s.shown[id], 0, false);
    const capAfterEdit = id === 'moon' && reached === 1 && previousStage === 1
      && s.shown.moon.includes('cap') && !s.statements.some(row => s.facts[row.id]?.includes('moon.crossed-stern-line'));
    if (reached === previousStage && !capAfterEdit) return;
    s.stageIndex[id] = reached;
    const testimony = people[id].stages[reached]!;
    const admitsFact = reached === 1 && people[id].stages.length === 3
      && (id !== 'moon' || s.shown.moon.includes('cap'));
    const line = admitsFact ? testimony.facts[0]!.text : testimony.claims[0]!;
    const statement = { id: 'a' + ++s.seq, t: s.now, speaker: id, text: line };
    s.statements.push(statement);
    s.facts[statement.id] = testimony.facts.filter(f => f.text === line).map(f => f.id);
    events.push({ type: 'speech', id: statement.id, text: line, pose: s.alert[id] ? testimony.alertPose : testimony.pose });
  }

  async function run(c: Command): Promise<Event[]> {
    if (s.verdict) return denied();
    const p = player(),
      events: Event[] = [];
    const same = (who: CharacterId) => place(s, who).zone === p.zone;
    switch (c.type) {
      case 'move':
      case 'position': {
        const zone = room(c.zone),
          spot = c.spot ?? c.zone;
        if (!zone?.spots.some(x => x.id === spot) || c.zone === 'vehicle' && s.now < 300) return denied();
        if (p.zone === c.zone && p.spot === spot) break;
        const cost = p.zone === c.zone ? 0 : room(p.zone).exits[c.zone];
        if (c.type === 'move' && cost === undefined) return denied();
        if (c.type === 'move') events.push(...await elapse(cost!));
        if (s.verdict) break;
        s.interview = null;
        move(s, 'purser', c.zone, spot);
        s.vision = {};
        s.displays = {};
        for (const id of cast) if (s.held[id] === 'escort') move(s, id, c.zone, spot);
        s.scenes = s.scenes.filter(sc => !sc.request.participants.some(x => sees(s, x.character.id)));
        break;
      }
      case 'perception':
        if (c.visible) s.vision = {
          ...c.visible
        };
        if (c.noise !== undefined) s.noise = c.noise;
        if (c.tailing !== undefined) s.tailing = c.tailing;
        if (c.watching !== undefined) s.watching = c.watching;
        s.scenes = s.scenes.filter(sc => !sc.request.participants.some(x => sees(s, x.character.id)));
        break;
      case 'escort':
      case 'isolate':
      case 'interview':
        if (!same(c.who)) return denied();
        if (c.type === 'isolate' && !(p.zone === 'office' || ['302', '303', '304'].includes(p.zone))) return denied();
        stopScene(c.who);
        if (c.type === 'interview') {
          s.interview = c.who;
          s.startTurn = s.statements.length;
          if (c.who === 'moon') expose('edited', exhibits.edited!, events);
        } else s.held[c.who] = c.type;
        break;
      case 'release':
        s.held[c.who] = null;
        if (s.interview === c.who) s.interview = null;
        break;
      case 'endInterview':
        s.interview = null;
        break;
      case 'promise':
        if (s.interview !== 'moon') return denied();
        s.shown.moon.push('promise');
        acknowledgeEvidence('moon', events);
        break;
      case 'present': {
        if (!s.interview || !Object.hasOwn(s.proof, c.id)) return denied();
        for (const key of s.proof[c.id]!) if (!s.shown[s.interview].includes(key)) s.shown[s.interview].push(key);
        acknowledgeEvidence(s.interview, events);
        break;
      }
      case 'ask': {
        const id = s.interview;
        if (!id || !c.text.trim()) return denied();
        const relevant = id === 'seo' || id === 'yoon' ? followups[id] : [];
        const prior = s.ledgers[id].filter(m => m.speaker === 'purser' && m.source === 'witnessed');
        const patient = new Set([...prior.map(m => m.content), c.text].filter(q => relevant.some(k => q.includes(k)))).size;
        const pressure = prior.some(m => m.topicIds.includes('pressure')) || pressureTerms.some(k => c.text.includes(k));
        s.stageIndex[id] = nextStage(id, s.stageIndex[id], s.shown[id], patient, pressure);
        const req = dialogueView(id, c.text),
          reply = await brain.interrogate(structuredClone(req));
        const detected = [...new Set(reply.detectedProbeIds)].filter(probe => req.probes.some(x => x.id === probe));
        s.alert[id] += detected.length;
        const topicIds = Array.from(new Set([...detected, ...(words.lockerTerms.some(w => c.text.includes(w)) ? ['locker'] : [])]));
        addMemory(s, id, {
          speaker: 'purser',
          source: 'witnessed',
          content: c.text,
          quote: c.text,
          confidence: 1,
          parentId: null,
          topicIds
        });
        s.statements.push({
          id: 'q' + ++s.seq,
          t: s.now,
          speaker: 'purser',
          text: c.text
        });
        const sid = 'a' + ++s.seq;
        s.statements.push({
          id: sid,
          t: s.now,
          speaker: id,
          text: reply.speech
        });
        const facts = reply.revealedFactIds.filter(key => req.revealable.some(f => f.id === key));
        s.facts[sid] = facts;
        events.push({
          type: 'speech',
          id: sid,
          text: reply.speech,
          pose: reply.poseState
        });
        if (facts.includes('moon.released-original')) {
          s.available.push('original');
          expose('original', exhibits.original!, events);
        }
        if (facts.includes('seo.photographed-contract')) {
          s.available.push('seoPhoto');
          expose('seoPhoto', exhibits.seoPhoto!, events);
        }
        events.push(...await elapse(2));
        break;
      }
      case 'underline': {
        const row = s.statements.find(x => x.id === c.id);
        if (!row) return denied();
        entry(s, 'statement', row.text, s.facts[row.id] ?? [], row.speaker, row.t, undefined, row.id);
        break;
      }
      case 'broadcast': {
        if (p.zone !== 'office' || !c.text.trim()) return denied();
        const topicIds = words.lockerTerms.some(w => c.text.includes(w)) ? ['locker'] : [];
        for (const id of cast) addMemory(s, id, {
          source: 'broadcast',
          speaker: 'purser',
          quote: c.text,
          content: c.text,
          confidence: 1,
          parentId: null,
          topicIds
        });
        events.push(...await elapse(5));
        break;
      }
      case 'inspect': {
        const obj = objects.find(o => o.id === c.id);
        if (!obj || obj.zone !== p.zone || obj.spot !== p.spot && obj.spot !== p.zone) return denied();
        if (obj.id === 'cutPadlock' && !canCutPadlock()) return denied();
        events.push(...await elapse(obj.minutes));
        if (s.verdict) break;
        let key = obj.id,
          description = obj.description;
        if (key === 'C-2') {
          if (s.pouch === 'C-2') {
            s.pouch = 'recovered';
            s.trip = null;
            s.available.push('pouch');
            key = 'pouch';
          } else if (s.disturbed) key = 'disturbed';
          description = exhibits[key] ?? description;
        }
        if (key === 'box' && s.truckOpened) {
          description = exhibits.openedBox!;
        } else if (key === 'box' && s.pouch === 'recovered') {
          description = exhibits.matchedKey!;
          s.truckOpened = true;
        }
        if (key === 'box' && s.pouch === 'carried' && place(s, 'kang').zone === 'vehicle') {
          s.pouch = 'recovered';
          s.available.push('pouch');
          expose('pouch', exhibits.pouch!, events);
        }
        if (key === 'cutPadlock') {
          s.truckOpened = true;
          key = 'box';
          description = exhibits.openedBox!;
        }
        if (key === 'reader') s.patrol.push(s.now);
        if (key === 'log') description += [...s.patrol].map(t => ' / ' + Math.floor(t / 60).toString().padStart(2, '0') + ':' + Math.floor(t % 60).toString().padStart(2, '0')).join('');
        expose(key, description, events);
        if (key === 'log' || key === 'manifest') entry(s, 'record', description, [key]);
        break;
      }
      case 'photo': {
        const at = s.displays[c.id];
        const visibleObject = ['stain', 'watch', 'table', 'cap'].includes(c.id) && objects.some(o => o.id === c.id && o.zone === p.zone && o.spot === p.spot);
        if (!visibleObject && !s.available.includes(c.id) && (!at || at.zone !== p.zone || at.spot !== p.spot)) return denied();
        const proof = c.id === 'box' && s.truckOpened ? 'openedBox' : c.id;
        const text = exhibits[proof] ?? objects.find(object => object.id === proof)?.description ?? words.normal;
        entry(s, 'photo', text, [proof]);
        break;
      }
      case 'cctv': {
        if (p.zone !== 'office' || !Number.isFinite(c.t) || c.t > s.now || c.t < -70) return denied();
        events.push(...await elapse(10));
        if (s.verdict) break;
        const frames = Object.entries(s.tracks).flatMap(([actor, track]) => {
          const f = track.findLast(row => row.t <= c.t);
          if (!f || room(f.zone).spots.find(x => x.id === f.spot)?.camera !== c.camera) return [];
          const blurred = actor === 'kang' && c.camera === 3 && Math.floor(c.t) === 36;
          return [{
            zone: f.zone,
            spot: f.spot,
            t: c.t,
            activity: words.normal,
            actor: blurred ? null : actor as keyof State['tracks'],
            band: blurred ? 'indistinct' as const : f.band,
            outfit: blurred ? words.unknown : f.outfit
          }];
        });
        let key = 'footage';
        if (c.camera === 3 && Math.floor(c.t) === 36) key = 'ambiguous';
        const crossing = frames.find(frame => frame.actor === 'kang');
        if (c.camera === 2 && crossing?.spot === 'landing' && s.cam2.some(t => c.t >= t && c.t < t + 2)) key = 'cam2';
        if (c.camera === 3 && crossing?.spot === 'passage-starboard' && s.cam3.some(t => c.t >= t && c.t < t + 2)) key = 'cam3';
        const text = exhibits[key] ?? (frames.length ? words.normal : words.empty);
        events.push({
          type: 'footage',
          camera: c.camera,
          t: c.t,
          frames,
          text
        });
        entry(s, 'record', text, [key], undefined, s.now, { id: c.camera, t: c.t });
        break;
      }
      case 'listen':
      case 'interrupt': {
        const sc = s.scenes.find(x => x.id === c.scene);
        if (!sc) return denied();
        if (c.type === 'listen' && sc.place.zone !== p.zone) return denied();
        const script = scriptFor(sc);
        if (c.type === 'interrupt') {
          if (c.played !== sc.played) return denied();
          s.scenes = s.scenes.filter(scene => scene !== sc);
          break;
        }
        if (sc.heardTurn === sc.played) break;
        sc.heardTurn = sc.played;
        const turn = script.turns[sc.played]!;
        if (turn.viaPhone) {
          events.push({ type: 'observation', id: sc.id, text: words.typing, viaPhone: true });
          break;
        }
        const text = c.clarity === 'high' ? turn.text : turn.text.split(/\s+/u).find(word => word.length > 1) ?? words.muffled;
        entry(s, 'overheard', text, [], turn.speaker);
        events.push({ type: 'observation', id: sc.id, text, viaPhone: false });
        break;
      }
      case 'wait':
        if (p.zone !== 'office') return denied();
        if (c.until !== undefined && (!Number.isFinite(c.until) || c.until < s.now)) return denied();
        events.push(...await elapse(Math.min(30, (c.until ?? s.now + 30) - s.now), true));
        break;
      case 'pin':
        if (c.from === c.to || !Object.hasOwn(s.proof, c.from) || !Object.hasOwn(s.proof, c.to)) return denied();
        s.notebook.links.push({
          from: c.from,
          to: c.to,
          tag: c.tag
        });
        break;
      case 'report':
        if (p.zone !== 'office' || !reportSlots.culprit!.some(o => o.id === c.report.answers.culprit)) return denied();
        s.verdict = judge(c.report, s.proof);
        events.push({
          type: 'ending',
          verdict: s.verdict
        });
        break;
    }
    return events;
  }
  // Serialize mutations across provider awaits without tying the clock to their latency.
  let previous = Promise.resolve();
  let before: State | null = null;
  function canCutPadlock() {
    const recorded = Object.values(s.proof).flat();
    return s.now >= 300 && s.pouch === 'overboard' && !s.truckOpened && recorded.includes('box') && recorded.includes('manifest');
  }
  function save() {
    const boundary = before ?? s;
    for (const scene of boundary.scenes) {
      if (scene.script) continue;
      const live = s.scenes.find(active => active.id === scene.id);
      scene.script = live ? scriptFor(live) : bindRumors(scene.request, fallbackScene(scene.request));
    }
    return JSON.stringify(boundary);
  }
  function option(id: string) {
    return {
      id,
      label: exhibits[id] ?? objects.find(o => o.id === id)?.label ?? words.normal
    };
  }
  function queue(fn: () => Promise<Event[]>) {
    const result = previous.then(async () => {
      before = structuredClone(s);
      try {
        return structuredClone(await fn());
      } finally {
        before = null;
        for (const key of pending.keys()) if (s.verdict || !s.scenes.some(sc => sc.id === key)) pending.delete(key);
      }
    });
    previous = result.then(() => { }, () => { });
    return result;
  }
  return {
    ship: structuredClone(ship),
    get interactables() {
      return objects.filter(object => object.id !== 'cutPadlock' || canCutPadlock())
        .map(({ id, label, zone, spot, minutes }) => ({ id, label, zone, spot, minutes }));
    },
    reportSlots: structuredClone(reportSlots),
    reportFields: structuredClone(reportFields),
    brainStatus: () => brain.status(),
    snapshot: (): Snapshot => structuredClone({
      now: s.now,
      purser: player(),
      people: perPerson(id => ({
        ...s.tracks[id].at(-1)!,
        alertness: s.alert[id],
        held: s.held[id]
      })),
      scenes: s.scenes.map(sc => ({
        id: sc.id,
        place: sc.place,
        played: sc.played,
        ready: !!sc.script,
        participants: sc.request.participants.map(p => p.character.id)
      })),
      exhibits: Object.keys(s.displays).map(option),
      possessions: [...new Set(s.available)].map(option),
      interview: s.interview,
      history: s.interview ? s.statements.slice(s.startTurn) : [],
      vehicleOpen: s.now >= 300,
      verdict: s.verdict,
      notebook: s.notebook,
      statements: s.statements
    }),
    command: (c, mode = 'generated') => queue(() => {
      playback = mode;
      return run(c);
    }),
    advance: (seconds, mode = 'generated') => queue(() => {
      playback = mode;
      return s.interview ? Promise.resolve([]) : elapse(seconds / 12);
    }),
    search: q => structuredClone(s.notebook.entries.filter(n => n.text.includes(q))),
    voyage: () => s.verdict ? voyage(s) : null,
    save,
    checkpoint: async () => save()
  };
}
