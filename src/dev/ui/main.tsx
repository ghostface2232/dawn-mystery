import { render } from 'preact';
import { signal } from '@preact/signals';
import { createSimulation, loadSimulation } from '../../sim';
import { ScriptedBrain } from '../../llm/scripted';
import type {
  Camera,
  CharacterId,
  Command,
  Event,
  FootageEvent,
  SpotId,
  ZoneId,
} from '../../contracts/sim';
import { u, names, cameras } from '../../content/ui';
import { Overlay } from '../../ui/Overlay';
import { useUi } from '../../ui/context';
import { clock, defaultPreferences, emptyNotes } from '../../ui/host';
import type { Focus, Screen, UiHost } from '../../ui/host';
import './world.css';
import originalStill from '../../../references/04-stern-4k.png';
const originalImage = new Image();
originalImage.src = originalStill;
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
  mountFrame(slot, channel, time, footage) {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 420;
    slot.append(canvas);
    draw(canvas, channel, time, footage);
    return () => canvas.remove();
  },
};
function draw(
  canvas: HTMLCanvasElement,
  channel: Camera | 'device' | 'original',
  time: number,
  footage?: FootageEvent,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  if (channel === 'original' && originalImage.complete && originalImage.naturalWidth) {
    const w = originalImage.naturalWidth,
      h = originalImage.naturalHeight;
    ctx.drawImage(originalImage, 0, h * 0.13, w, h * 0.75, 0, 0, 960, 420);
    return;
  }
  ctx.clearRect(0, 0, 960, 420);
  ctx.fillStyle = '#202626';
  ctx.fillRect(0, 0, 960, 420);
  ctx.strokeStyle = '#394040';
  ctx.beginPath();
  for (let i = 0; i < 960; i += 40) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 420);
  }
  for (let i = 0; i < 420; i += 40) {
    ctx.moveTo(0, i);
    ctx.lineTo(960, i);
  }
  ctx.stroke();
  ctx.fillStyle = '#c8ceca';
  ctx.font = '22px sans-serif';
  ctx.textAlign = 'center';
  const s = snapshot.value;
  ctx.fillText(
    typeof channel === 'number'
      ? cameras[channel - 1]!
      : channel === 'original'
        ? u.footage
        : sim.ship.find((z) => z.id === s.purser.zone)!.label,
    480,
    145,
  );
  const rows =
    footage?.frames.map((f) => (f.actor ? names[f.actor] : u.unknown) + ' · ' + f.outfit) ?? [];
  rows.forEach((line, i) => ctx.fillText(line, 480, 195 + i * 30));
  if (channel === 'original') {
    ctx.fillStyle = '#debb62';
    ctx.fillText(s.possessions.find((x) => x.id === 'original')?.label ?? clock(time), 480, 245);
  }
}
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
      <section class="chart">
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
              <button onClick={() => open(k)}>{u[k]}</button>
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
