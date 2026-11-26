import { render } from 'preact';
import { signal } from '@preact/signals';
import { createSimulation, loadSimulation } from '../../sim';
import { ScriptedBrain } from '../../llm/scripted';
import type {
  CharacterId,
  Command,
  Event,
  SpotId,
  ZoneId,
} from '../../contracts/sim';
import { locationPlate } from '../../ui/scenes';
import { u, names } from '../../content/ui';
import { Overlay } from '../../ui/Overlay';
import { useUi } from '../../ui/context';
import { defaultPreferences, emptyNotes } from '../../ui/host';
import type { Focus, Screen, UiHost } from '../../ui/host';
import './world.css';
import originalStill from '../../../references/04-stern-4k.png';
const brain = new ScriptedBrain();
let sim = createSimulation(7, brain),
  page: Screen = 'title';
const snapshot = signal(sim.snapshot()),
  focus = signal<Focus>(null),
  listeners = new Set<Parameters<UiHost['subscribe']>[0]>();
function sync(events: Event[], heard?: { speaker?: CharacterId; clarity: 'low' | 'high' }) {
  snapshot.value = sim.snapshot();
  for (const event of events) for (const listener of listeners) listener(event, heard);
}
function defaultFocus() {
  const p = snapshot.value.purser;
  const obj = sim.interactables.find((x) => x.zone === p.zone && x.spot === p.spot);
  const who = (Object.keys(snapshot.value.people) as CharacterId[]).find(
    (id) => snapshot.value.people[id].zone === p.zone,
  );
  focus.value = obj
    ? { kind: 'object', id: obj.id, label: obj.label }
    : who
      ? { kind: 'person', id: who, label: names[who] }
      : null;
}
const host: UiHost = {
  ship: sim.ship,
  interactables: sim.interactables,
  reportFields: sim.reportFields,
  snapshot,
  focus,
  notes: signal(emptyNotes()),
  preferences: signal({ ...defaultPreferences }),
  brainStatus: () => sim.brainStatus(),
  voyage: () => sim.voyage(),
  subscribe(fn) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  async command(cmd: Command) {
    const events = await sim.command(cmd, 'scripted');
    sync(
      events,
      cmd.type === 'listen'
        ? {
            clarity: cmd.clarity,
            speaker: sim.snapshot().notebook.entries.at(-1)?.speaker as CharacterId,
          }
        : undefined,
    );
    if (cmd.type === 'move' || cmd.type === 'position') defaultFocus();
    return events;
  },
  screenChanged(next) {
    page = next;
    if (next !== 'hud' && document.pointerLockElement) document.exitPointerLock();
  },
  async save() {
    const state = await sim.checkpoint();
    localStorage.setItem(
      'saebyeok.ui.1',
      JSON.stringify({ state, notes: host.notes.value, preferences: host.preferences.value }),
    );
  },
  async load() {
    const raw = localStorage.getItem('saebyeok.ui.1');
    if (!raw) return false;
    const data = JSON.parse(raw);
    sim = loadSimulation(data.state, brain);
    host.notes.value = { ...emptyNotes(), ...data.notes };
    host.preferences.value = { ...defaultPreferences, ...data.preferences };
    sync([]);
    defaultFocus();
    return true;
  },
  restart() {
    sim = createSimulation(7, brain);
    host.notes.value = emptyNotes();
    sync([]);
    defaultFocus();
  },
  mountFrame(slot, channel, _time, footage) {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 420;
    slot.append(canvas);
    const context = canvas.getContext('2d');
    const still = new Image();
    function message(text: string) {
      if (!context) return;
      context.fillStyle = '#191a19';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#d5d5cc';
      context.font = '24px Galmuri';
      context.fillText(text, 38, 220);
    }
    message(u.tuning);
    still.onerror = () => message(u.noSignal);
    still.onload = () => {
      if (!context) return;
      const crop = channel === 'original' ? .13 : 0;
      context.drawImage(still, 0, crop * still.height, still.width,
        still.height * (1 - crop * 2), 0, 0, canvas.width, canvas.height);
      if (footage?.frames.length) {
        context.fillStyle = '#111b';
        context.fillRect(0, 319, 960, 101);
        context.fillStyle = '#ededeb';
        context.font = '20px Pretendard';
        footage.frames.forEach((frame, index) => {
          const speaker = frame.actor ? names[frame.actor] : u.unknown;
          context.fillText(speaker + ' · ' + frame.outfit, 24, 350 + index * 25);
        });
      }
    };
    const plate = typeof channel === 'number' ? 'cam-' + channel : locationPlate(snapshot.value.purser.zone);
    still.src = channel === 'original' ? originalStill : '/assets/ui/' + plate + '.webp';
    return () => {
      still.onload = null;
      still.onerror = null;
      canvas.remove();
    };
  },
};
function World() {
  const { run, open, record } = useUi(),
    s = snapshot.value,
    p = s.purser,
    z = host.ship.find((x) => x.id === p.zone)!,
    neighbors = host.ship.filter((x) => z.exits[x.id] !== undefined),
    objects = host.interactables.filter(
      (x) => x.zone === p.zone && (x.spot === p.spot || x.spot === p.zone),
    ),
    people = (Object.keys(s.people) as CharacterId[]).filter((id) => s.people[id].zone === p.zone);
  const scene = s.scenes.find((x) => x.place.zone === p.zone);
  const move = (zone: ZoneId, spot?: SpotId) => run({ type: 'move', zone, spot });
  return (
    <>
      <section class="chart"><button class="map-trigger" onClick={() => open('map')}>{u.plan}</button>
        <small>
          {u.crossing}　/　{u.snapshot}
        </small>
        <h2>{z.label}</h2>
        <div class="route-line" />
        <label>
          {u.zones}
          <select
            value=""
            onChange={(e) => {
              const [zone, spot] = e.currentTarget.value.split('/');
              if (zone) void move(zone as ZoneId, spot as SpotId);
            }}
          >
            <option value="">{u.choose}</option>
            {neighbors.flatMap((n) =>
              n.spots
                .filter((spot) => spot.id === n.id || spot.concealedFrom.length)
                .map((spot) => (
                  <option value={spot.id === n.id ? n.id : n.id + '/' + spot.id}>
                    {spot.label}　{u.cost(z.exits[n.id]!)}
                  </option>
                )),
            )}
          </select>
        </label>
        <label>
          {u.spots}
          <select value={p.spot} onChange={(e) => move(z.id, e.currentTarget.value as SpotId)}>
            {z.spots.map((v) => (
              <option value={v.id}>{v.label}</option>
            ))}
          </select>
        </label>
      </section>
      <section class="surround">
        <h3>{u.objects}</h3>
        {objects.map((o) => (
          <button
            data-object={o.id}
            onClick={async () => {
              focus.value = { kind: 'object', id: o.id, label: o.label };
              const es = await run({ type: 'inspect', id: o.id }),
                e = es.find((e) => e.type === 'inspection');
              if (e && !snapshot.value.verdict) {
                record.value = e.text;
                open('record');
              }
            }}
          >
            {o.label}　{u.cost(o.minutes)}
          </button>
        ))}
        {!objects.length && <p>{u.none}</p>}
        <h3>{u.people}</h3>
        {people.map((id) => (
          <button
            data-person={id}
            onClick={() => {
              focus.value = { kind: 'person', id, label: names[id] };
              open('person');
            }}
          >
            {names[id]}　→
          </button>
        ))}
        {!people.length && <p>{u.noPeople}</p>}
        {scene && (
          <div>
            {(['high', 'low'] as const).map((clarity) => (
              <button onClick={() => run({ type: 'listen', scene: scene.id, clarity })}>
                {clarity === 'high' ? u.listen : u.distant}
              </button>
            ))}
            <button
              onClick={() => run({ type: 'interrupt', scene: scene.id, played: scene.played })}
            >
              {u.interrupt}
            </button>
          </div>
        )}
        {z.id === 'office' && (
          <>
            <h3>{u.devices}</h3>
            {(['cctv', 'broadcast', 'wait', 'report'] as const).map((k) => (
              <button data-station={k} onClick={() => open(k)}>{u[k]}</button>
            ))}
          </>
        )}
      </section>
    </>
  );
}
defaultFocus();
document.title = u.title;
render(<Overlay host={host} worldControls={<World />} />, document.getElementById('root')!);
const ticker = setInterval(async () => {
  if (page === 'hud' && !document.hidden && !sim.snapshot().verdict)
    sync(await sim.advance(1, 'scripted'));
}, 1000);
window.addEventListener('pagehide', () => clearInterval(ticker), { once: true });
