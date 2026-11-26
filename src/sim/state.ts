import type { CharacterId, MemoryEntry, SceneRequest, SceneScript } from '../contracts/brain';
import type { Actor, Entry, Frame, Place, Snapshot, Statement, VoyageLog } from '../contracts/sim';
import { cast, nightTracks } from '../content/case/night';
import { evidenceGroups } from '../content/case/evidence';
import { initialLedger } from '../content/case/memories';
export function perPerson<T>(fn: (id: CharacterId) => T) {
  return Object.fromEntries(cast.map(id => [id, fn(id)])) as Record<CharacterId, T>;
}
export interface Scene {
  id: string;
  place: Place;
  request: SceneRequest;
  played: number;
  heardTurn?: number;
  script?: SceneScript;
}
export interface State {
  version: 1 | 2;
  seed: number;
  now: number;
  seq: number;
  tracks: Record<Actor, Frame[]>;
  ledgers: Record<CharacterId, MemoryEntry[]>;
  held: Record<CharacterId, 'isolate' | 'escort' | null>;
  alert: Record<CharacterId, number>;
  shown: Record<CharacterId, string[]>;
  stageIndex: Record<CharacterId, number>;
  interview: CharacterId | null;
  startTurn: number;
  statements: Statement[];
  facts: Record<string, string[]>;
  available: string[];
  displays: Record<string, Place>;
  notebook: Snapshot['notebook'];
  proof: Record<string, string[]>;
  scenes: Scene[];
  verdict: Snapshot['verdict'];
  pouch: 'C-2' | 'carried' | 'recovered' | 'overboard';
  truckOpened: boolean;
  disturbed: boolean;
  trip: null | {
    step: number;
    at: number;
    reason: 'alarm' | 'opening';
  };
  alerted: boolean;
  cam2: number[];
  cam3: number[];
  vision: Partial<Record<CharacterId, boolean>>;
  noise: number;
  tailing: CharacterId | null;
  watching: boolean;
  patrol: number[];
}
export function initial(seed: number): State {
  const tracks = nightTracks();
  return {
    version: 2,
    seed,
    now: 80,
    seq: 0,
    tracks,
    ledgers: perPerson(initialLedger),
    held: perPerson(() => null),
    alert: perPerson(() => 0),
    shown: perPerson(() => []),
    stageIndex: perPerson(() => 0),
    interview: null,
    startTurn: 0,
    statements: [],
    facts: {},
    available: [],
    displays: {},
    notebook: {
      entries: [],
      links: []
    },
    proof: {},
    scenes: [],
    verdict: null,
    pouch: 'C-2',
    truckOpened: false,
    disturbed: false,
    trip: null,
    alerted: false,
    cam2: [],
    cam3: [],
    vision: {},
    noise: 0,
    tailing: null,
    watching: true,
    patrol: []
  };
}
export function place(s: State, id: Actor): Place {
  const {
    zone,
    spot
  } = s.tracks[id].at(-1)!;
  return {
    zone,
    spot
  };
}
export function entry(s: State, kind: Entry['kind'], text: string, keys: string[], speaker?: Entry['speaker'], t = s.now, camera?: Entry['camera'], statementId?: string) {
  const id = 'n' + ++s.seq;
  s.notebook.entries.push({
    id,
    t,
    kind,
    text,
    ...(statementId ? { statementId } : {}),
    ...(camera ? { camera } : {}),
    ...(kind === 'photo' || kind === 'record' ? { at: place(s, 'purser') } : {}),
    ...(speaker ? {
      speaker
    } : {})
  });
  s.proof[id] = keys;
}
export function voyage(s: State): VoyageLog {
  const nodes = new Map<string, VoyageLog['rumors'][number]>();
  for (const id of cast) for (const m of s.ledgers[id]) nodes.set(m.id, {
    id: m.id,
    owner: id,
    children: []
  });
  const roots: VoyageLog['rumors'] = [];
  for (const id of cast) for (const m of s.ledgers[id]) {
    const parent = m.parentId && nodes.get(m.parentId);
    (parent ? parent.children : roots).push(nodes.get(m.id)!);
  }
  return structuredClone({
    tracks: s.tracks,
    ledgers: s.ledgers,
    rumors: roots,
    pouch: s.pouch,
    evidence: evidenceGroups.map(group => ({ ...group, notebookIds: s.notebook.entries.filter(item => s.proof[item.id]?.some(key => group.objectTags.includes(key))).map(item => item.id) }))
  });
}
