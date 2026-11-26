import type { CharacterId, MemoryEntry, SceneMemory, SceneParticipant, SceneRequest, SceneScript } from '../contracts/brain';
import type { Actor, SpotId, ZoneId } from '../contracts/sim';
import { cast, frame } from '../content/case/night';
import { gossipLines } from '../content/case/gossip';
import { people, stage } from '../content/case/people';
import { room } from '../content/case/ship';
import { words } from '../content/case/evidence';
import { place, type State, type Scene } from './state';
export function move(s: State, id: Actor, zone: ZoneId, spot: SpotId = zone, activity?: string) {
  s.tracks[id].push(frame(id, s.now, zone, spot, activity));
}
export function sees(s: State, id: CharacterId) {
  const p = place(s, 'purser'),
    npc = place(s, id);
  if (s.tailing === id) return true;
  if (s.vision[id] !== undefined) return s.vision[id];
  return p.zone === npc.zone && (s.noise > .6 || !room(p.zone).spots.find(x => x.id === p.spot)?.concealedFrom.includes(npc.spot));
}
export function addMemory(s: State, id: CharacterId, m: Omit<MemoryEntry, 'id' | 't'>) {
  const row = {
    ...m,
    id: 'm' + ++s.seq,
    t: s.now
  };
  s.ledgers[id].push(row);
  if (id === 'kang' && m.topicIds.includes('locker') && !s.alerted && s.pouch === 'C-2') {
    s.alerted = true;
    s.trip = {
      at: s.now + 6,
      step: 0,
      reason: 'alarm'
    };
  }
  return row;
}
// Keep verbatim private observations and free-form quotations in the ledger.
// Project only an authorized account or a bounded public topic into a prompt.
export function memories(s: State, id: CharacterId, authorizedFacts: string[]): MemoryEntry[] {
  return s.ledgers[id].flatMap(m => {
    if (m.id.startsWith('seed-') && m.topicIds.every(key => authorizedFacts.includes(key))) return [{ ...m }];
    if (m.id.startsWith('seed-')) return m.topicIds.includes('public') ? [{
      ...m
    }] : [];
    const content = m.topicIds.includes('locker') ? words.locker : m.topicIds.includes('pressure') ? words.pressureRumor : words.interviewRumor;
    return [{
      ...m,
      content,
      quote: null,
      topicIds: m.topicIds.filter(x => x === 'locker' || x === 'pressure')
    }];
  });
}
const rotations: CharacterId[][] = [['jung', 'seo', 'yoon', 'lee', 'moon', 'kang'], ['seo', 'lee', 'moon', 'jung', 'kang', 'yoon'], ['lee', 'kang', 'yoon', 'moon', 'jung', 'seo']];
export function schedule(s: State): Scene[] {
  const slot = Math.floor(s.now / 30),
    order = rotations[((s.seed + slot) % 3 + 3) % 3]!;
  const zones: ZoneId[] = ['lounge', 'store', 'dorm'];
  for (const [index, id] of order.entries()) {
    if (s.held[id] || s.interview === id || id === 'kang' && (s.trip || s.truckOpened || s.alert.kang > 0)) continue;
    move(s, id, s.alert[id] >= 3 ? 'dorm' : zones[Math.floor(index / 2)]!);
  }
  const groups = new Map<string, CharacterId[]>();
  for (const id of cast) {
    if (s.held[id] || s.interview === id || sees(s, id) || id === 'kang' && s.trip) continue;
    const p = place(s, id),
      group = groups.get(p.spot) ?? [];
    group.push(id);
    groups.set(p.spot, group);
  }
  const scenes: Scene[] = [];
  for (const group of groups.values()) while (group.length >= 2) {
    const ids = group.splice(0, group.length === 4 ? 2 : 3),
      p = place(s, ids[0]!);
    const participants = ids.map((id): SceneParticipant => {
      const sheet = stage(id, s.stageIndex[id], s.alert[id]);
      const disposition = people[id].stages[s.stageIndex[id]]!;
      const guarded = s.alert[id] > 0 || ['defensive', 'evasive', 'nervous', 'angry'].includes(disposition.pose);
      const visible = memories(s, id, []);
      const rumors = visible.filter(m => m.parentId !== null || m.speaker === 'purser');
      const share = id === 'jung' ? rumors.filter(m => m.t >= s.now - 30) : id === 'kang' ? [] : rumors.slice(-1);
      return {
        character: sheet.character,
        memories: visible,
        inclinedToShare: share.map(m => m.id),
        scriptedLines: [...share.map(m => m.content), ...gossipLines(id, ids, guarded)]
      };
    });
    scenes.push({
      id: 'scene-' + ++s.seq,
      played: 0,
      place: p,
      request: {
        now: s.now,
        place: room(p.zone).label,
        participants,
        turnCount: 6,
        commonRules: words.rules
      }
    });
  }
  return scenes;
}
export function fallbackScene(req: SceneRequest): SceneScript {
  const turns = Array.from({
    length: req.turnCount
  }, (_, i) => {
    const participant = req.participants[i % req.participants.length]!;
    return {
      speaker: participant.character.id,
      text: participant.scriptedLines[Math.min(Math.floor(i / req.participants.length), participant.scriptedLines.length - 1)]!,
      viaPhone: false
    };
  });
  return {
    turns,
    origin: 'scripted',
    memories: []
  };
}
export function bindRumors(s: State, req: SceneRequest, script: SceneScript) {
  for (const p of req.participants) {
    const turn = script.turns.find(t => t.speaker === p.character.id);
    if (!turn) continue;
    for (const id of p.inclinedToShare) {
      const original = s.ledgers[p.character.id].find(row => row.id === id);
      if (original && !turn.text.includes(original.content)) turn.text += ' ' + original.content;
    }
  }
  return script;
}
export function commitTurn(s: State, scene: Scene, script: SceneScript) {
  const idx = scene.played++,
    turn = script.turns[idx];
  if (!turn) return;
  const speaker = scene.request.participants.find(p => p.character.id === turn.speaker);
  if (!speaker) return;
  const candidates: SceneMemory[] = script.memories.filter(m => m.afterTurn === idx && m.speaker === turn.speaker);
  for (const listener of scene.request.participants) {
    const owner = listener.character.id;
    if (owner === turn.speaker) continue;
    const proposed = candidates.filter(m => m.owner === owner);
    // A scripted or terse provider may omit the transfer of a designated rumor.
    const firstSpeech = script.turns.findIndex(t => t.speaker === turn.speaker) === idx;
    if (firstSpeech) for (const parentId of speaker.inclinedToShare) {
      if (!proposed.some(m => m.parentId === parentId)) proposed.push({
        owner,
        speaker: turn.speaker,
        afterTurn: idx,
        parentId,
        topicIds: [],
        source: 'hearsay',
        content: speaker.memories.find(m => m.id === parentId)!.content,
        quote: turn.text,
        confidence: .85
      });
    }
    for (const m of proposed) {
      const parent = speaker.memories.some(r => r.id === m.parentId) ? s.ledgers[turn.speaker].find(r => r.id === m.parentId) : undefined;
      if (m.parentId && !parent) continue;
      addMemory(s, owner, {
        source: turn.viaPhone ? 'message' : 'hearsay',
        speaker: turn.speaker,
        content: parent && firstSpeech && speaker.inclinedToShare.includes(parent.id) ? (parent.parentId ? words.rumorPrefix : '') + parent.content : m.content,
        quote: turn.text,
        confidence: Math.max(0, Math.min(m.confidence, (parent?.confidence ?? 1) * .8)),
        parentId: parent?.id ?? null,
        topicIds: parent?.topicIds ?? []
      });
    }
  }
}
