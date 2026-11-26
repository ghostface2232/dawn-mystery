import { signal } from '@preact/signals';
import { AudioHost } from '../audio/host';
import type { Sound } from '../audio/foley';
import type { BrainCallOptions, DialogueBrain } from '../contracts/brain';
import type { CharacterId, Command, Event, PoseState, ZoneId } from '../contracts/sim';
import { createBrain, ScriptedBrain } from '../llm';
import { createSimulation, loadSimulation } from '../sim';
import { defaultPreferences, emptyNotes } from '../ui/host';
import type { Focus, Screen, UiHost } from '../ui/host';
import { sceneAt, zones } from './scenery';
import { exhibitPlate, frameRenderer } from './frames';

export const streaming = signal('');
export const distant = signal(false);
export const poses = signal<Partial<Record<CharacterId, PoseState>>>({});
const live = createBrain({ proxyUrl: import.meta.env.VITE_LLM_PROXY_URL || '/api/llm' });
const scripted = new ScriptedBrain();
let proxyStatus = live.status();
async function availableBrain() {
  return (await proxyStatus).mode === 'llm' ? live : scripted;
}
function streamSpeech(delta: string) {
  if (!streaming.value && snapshot.value.interview) {
    hush();
    voice = snapshot.value.interview;
    audio?.startMurmur(voice);
  }
  streaming.value += delta;
}
const brain: DialogueBrain = {
  status: () => proxyStatus,
  synthesizeScene: async (request, options) => (await availableBrain()).synthesizeScene(request, options),
  interrogate: async (request, options?: BrainCallOptions & { onSpeechReset?: () => void }) => {
    const playbackOptions = {
      ...options,
      onSpeechDelta: streamSpeech,
      onSpeechReset() {
        streaming.value = '';
        hush();
        options?.onSpeechReset?.();
      }
    };
    return (await availableBrain()).interrogate(request, playbackOptions);
  },
};
let sim = createSimulation(7, brain);
const snapshot = signal(sim.snapshot());
const focus = signal<Focus>(null);
const framedTarget = signal<string | null>(null);
export const page = signal<Screen>('title');
let audio: AudioHost | undefined;
let voice: CharacterId | undefined;
let voiceTimer = 0;
let heardScene: string | undefined;

let pendingInputs = 0;
let previous: Promise<unknown> = Promise.resolve();
function serialize<T>(work: () => Promise<T>) {
  const result = previous.then(work);
  previous = result.catch(() => undefined);
  return result;
}
const storage = 'saebyeok.game.v1';
const listeners = new Set<Parameters<UiHost['subscribe']>[0]>();
document.addEventListener('click', () => {
  void AudioHost.unlock().then(host => {
    audio = host;
    soundscape();
  }).catch(console.warn);
}, { once: true, capture: true });

function watching() {
  return page.value === 'hud' && !distant.value;
}

function perception() {
  const { purser, people } = sim.snapshot();
  const { view } = sceneAt(purser);
  const visible: Partial<Record<CharacterId, boolean>> = {};
  for (const who of Object.keys(people) as CharacterId[]) {
    visible[who] = people[who].zone === purser.zone && !view.concealedFrom.includes(people[who].spot);
  }
  return sim.command({
    type: 'perception', watching: watching(), visible,
    noise: view.concealedFrom.length ? 0 : .2,
  });
}

let lastScrub = -Infinity;
document.addEventListener('input', event => {
  if (page.value !== 'cctv' || performance.now() - lastScrub < 180) return;
  if (event.target instanceof HTMLInputElement && event.target.type === 'range') {
    audio?.play('crt-scrub', 'ui');
    lastScrub = performance.now();
  }
});
document.addEventListener('click', event => {
  if (page.value === 'notebook' && event.target instanceof Element &&
      event.target.closest('.book-tabs button, .contents-page button')) audio?.play('page', 'ui');
});

function soundscape() {
  const s = snapshot.value;
  audio?.setListener({ ...s.purser, zone: sceneAt(s.purser).zone.audioZone });
  audio?.setNight(s.now, Math.min(1, Math.max(...Object.values(s.people).map(p => p.alertness)) / 4));
}
function hush() {
  clearTimeout(voiceTimer);
  if (voice) audio?.stopMurmur(voice);
  voice = undefined;
  if (heardScene) audio?.noticed(heardScene);
  heardScene = undefined;
}
function speak(who: CharacterId, text: string, scene?: string, clarity = 1) {
  hush();
  heardScene = scene;
  if (scene) audio?.setEavesdrop(scene, clarity);
  voice = who;
  audio?.startMurmur(who, scene);
  const duration = Math.min(7100, Math.max(2000, text.length * 105));
  voiceTimer = window.setTimeout(hush, duration);
  return duration;
}
async function save() {
  const state = await sim.checkpoint();
  localStorage.setItem(storage, JSON.stringify({ state, notes: host.notes.value, preferences: host.preferences.value, poses: poses.value, distant: distant.value }));
}
async function sync(events: Event[], cmd?: Command) {
  const old = snapshot.value;
  if (!sim.snapshot().verdict) await perception();
  const s = sim.snapshot();
  snapshot.value = s;
  if (old.purser.zone !== s.purser.zone || old.purser.spot !== s.purser.spot) {
    distant.value = false;
    focus.value = null;
    audio?.footsteps(s.purser.zone === 'corridor' ? 'carpet' : 'steel', 'purser', 2);
  }
  soundscape();
  for (const event of events) {
    let heard: { speaker: CharacterId; clarity: 'low' | 'high' } | undefined;
    if (event.type === 'observation' && !event.viaPhone && cmd?.type === 'listen') {
      const speaker = s.notebook.entries.at(-1)?.speaker as CharacterId;
      heard = { speaker, clarity: cmd.clarity };
      const clarity = cmd.clarity === 'high' ? .95 : .22;
      speak(speaker, event.text, event.id, clarity);
    }
    if (event.type === 'speech' && s.interview) {
      poses.value = { ...poses.value, [s.interview]: event.pose };
      speak(s.interview, event.text);
    }
    if (event.type === 'ending') audio?.play(event.verdict.ending);
    if (event.type === 'notice' && event.id === 'opened') audio?.play('hydraulic-buzzer');
    if (event.type === 'inspection' && event.id === 'pouch' && s.people.kang.held === 'escort') audio?.play('caught');
    for (const listener of listeners) listener(event, heard);
  }
  if (!s.verdict && Math.floor(old.now / 30) !== Math.floor(s.now / 30)) await save();
}

const effects: Partial<Record<Screen | Command['type'], Sound>> = {
  notebook: 'page', map: 'page', camera: 'phone', footage: 'phone', cctv: 'crt-power',
  report: 'stamp', photo: 'shutter', underline: 'pen', pin: 'thread', log: 'page',
};

function route(from: ZoneId, to: ZoneId): ZoneId[] {
  const paths: ZoneId[][] = [[from]];
  const seen = new Set([from]);
  for (const path of paths) {
    const last = path.at(-1)!;
    if (last === to) return path.slice(1);
    for (const zone of zones[last].exits) {
      if (seen.has(zone)) continue;
      seen.add(zone);
      paths.push([...path, zone]);
    }
  }
  return [];
}

async function execute(cmd: Command) {
  if (cmd.type === 'report') await save();
  if (cmd.type === 'move') {
    const scene = snapshot.value.scenes.find(scene => scene.place.zone === snapshot.value.purser.zone);
    if (scene) {
      audio?.noticed(scene.id);
      hush();
      const destination = zones[cmd.zone].spots[cmd.spot ?? cmd.zone]!;
      if (cmd.zone === scene.place.zone && !destination.concealedFrom.includes(scene.place.spot)) {
        await sim.command({ type: 'interrupt', scene: scene.id, played: scene.played });
      }
    }
    for (const zone of route(snapshot.value.purser.zone, cmd.zone).slice(0, -1)) {
      await sim.command({ type: 'perception', watching: watching(), visible: {} });
      await sync(await sim.command({ type: 'move', zone }));
      if (snapshot.value.verdict) return [];
    }
  }
  // Actors can change spots midway through a charged action. During that span
  // the simulation checks concealment against each new position itself.
  await sim.command({ type: 'perception', watching: watching(), visible: {} });
  if (cmd.type === 'inspect') {
    if (cmd.id === 'reader') audio?.play('reader');
    if (cmd.id === 'closer' || cmd.id === 'gap') audio?.play('stiff-closer');
    if (/^[A-D]-[1-4]$/.test(cmd.id)) audio?.play('locker');
  }
  if (cmd.type === 'broadcast') audio?.broadcast();
  const effect = effects[cmd.type];
  if (effect) audio?.play(effect, 'ui');
  const events = await sim.command(cmd);
  await sync(events, cmd);
  return events;
}

export const host: UiHost = {
  snapshot, focus, framedTarget, streaming, longDistanceTravel: true,
  scenePlate(exhibit) {
    const plate = sceneAt(snapshot.value.purser).plate;
    return exhibit ? exhibitPlate(sim, exhibit) ?? plate : plate;
  },
  ship: sim.ship,
  get interactables() { return sim.interactables; },
  reportFields: sim.reportFields,
  preferences: signal({ ...defaultPreferences }), notes: signal(emptyNotes()),
  brainStatus: () => sim.brainStatus(), voyage: () => sim.voyage(),
  subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  async command(cmd) {
    pendingInputs++;
    try { return await serialize(() => execute(cmd)); }
    finally { pendingInputs--; streaming.value = ''; }
  },
  screenChanged(next) {
    page.value = next;
    if (next === 'settings') proxyStatus = live.status();
    if (next !== 'interview') hush();
    if (next === 'broadcast') audio?.play('microphone', 'ui');
    const effect = effects[next];
    if (effect) audio?.play(effect, 'ui');
    if (next === 'report') void save().catch(console.warn);
    if (!snapshot.value.verdict) {
      void perception();
    }
  },
  mountFrame: frameRenderer(() => sim, target => { framedTarget.value = target; }),
  save,
  async load() {
    const raw = localStorage.getItem(storage);
    if (!raw) return false;
    const data = JSON.parse(raw);
    hush();
    sim = loadSimulation(data.state, brain);
    host.notes.value = { ...emptyNotes(), ...data.notes };
    host.preferences.value = { ...defaultPreferences, ...data.preferences };
    poses.value = data.poses ?? {};
    distant.value = Boolean(data.distant);
    focus.value = null;
    snapshot.value = sim.snapshot();
    soundscape();
    return true;
  },
  restart() {
    sim = createSimulation(7, brain);
    host.notes.value = emptyNotes();
    poses.value = {};
    distant.value = false;
    focus.value = null;
    snapshot.value = sim.snapshot();
    soundscape();
  },
};

let ticking = false;
const tick = window.setInterval(async () => {
  if (pendingInputs || ticking || page.value !== 'hud' || document.hidden || snapshot.value.verdict) return;
  ticking = true;
  try {
    await serialize(async () => {
      if (page.value !== 'hud' || snapshot.value.verdict) return;
      await sim.command({ type: 'perception', watching: watching(), visible: {} });
      await sync(await sim.advance(1));
      const s = snapshot.value;
      const scene = s.scenes.find(scene => scene.place.zone === s.purser.zone);
      if (scene && page.value === 'hud') {
        const clear = !distant.value && sceneAt(s.purser).view.concealedFrom.includes(scene.place.spot);
        await execute({ type: 'listen', scene: scene.id, clarity: clear ? 'high' : 'low' });
      }
    });
  } finally { ticking = false; }
}, 1000);
window.addEventListener('pagehide', () => {
  clearInterval(tick);
  hush();
  void audio?.dispose();
}, { once: true });
