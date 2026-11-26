import './desk.css';
import { ship } from '../../content/case/ship';
import type { SpotId, ZoneId } from '../../contracts/sim';
import { buses, signatures, type Voice } from '../../audio/design';
import { effects, scores, type Sound } from '../../audio/foley';
import { AudioHost } from '../../audio/host';
import { walk } from './walk';
import { clips, renderClip } from './render';

Object.assign(window, { ferryAudition: { clips, renderClip } });
const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const zone = get<HTMLSelectElement>('zone');
const spot = get<HTMLSelectElement>('spot');
const status = get<HTMLOutputElement>('status');
let host: AudioHost | undefined;
let finish: ReturnType<typeof setTimeout> | undefined;
let clarity = 1;
const initialize: (() => void)[] = [];
function button(group: string, name: string, click: () => void) {
  const element = document.createElement('button');
  element.textContent = name.replaceAll('-', ' ');
  element.onclick = () => { click(); status.value = name; };
  get(group).append(element);
}
function slider(group: string, name: string, value: number, min: number, max: number, change: (value: number) => void) {
  const label = document.createElement('label');
  const caption = document.createElement('span');
  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = max > 1 ? '1' : '0.01';
  input.value = String(value);
  function update() {
    caption.textContent = name + ' · ' + input.value;
    change(input.valueAsNumber);
  }
  input.oninput = update;
  label.append(caption, input);
  get(group).append(label);
  update();
  initialize.push(update);
}
function move() { host?.setListener({ zone: zone.value as ZoneId, spot: spot.value as SpotId }); }
function positions() {
  spot.replaceChildren(...ship.find(room => room.id === zone.value)!.spots.map(anchor => new Option(anchor.label, anchor.id)));
  move();
}
zone.replaceChildren(...ship.map(room => new Option(room.label, room.id)));
zone.value = 'corridor';
zone.onchange = positions;
spot.onchange = move;
positions();
slider('scene', 'Clarity', 1, 0, 1, value => { clarity = value; host?.setEavesdrop('desk', value); });
slider('scene', 'Tension', 0, 0, 1, value => host?.setTension(value));
slider('scene', 'Game minute', 80, 80, 360, value => host?.setTime(value));
for (const bus of ['master', ...buses] as const) slider('mix', bus, bus === 'master' ? 0.8 : 1, 0, 1, value => host?.setVolume(bus, value));
for (const voice of Object.keys(signatures) as Voice[]) button('voices', voice, () => {
  host?.noticed('desk');
  host?.setEavesdrop('desk', clarity);
  host?.startMurmur(voice, 'desk');
});
button('voices', 'Noticed · silence', () => host?.noticed('desk'));
const notebookSounds = new Set<Sound>(['page', 'pen', 'stamp', 'pin', 'thread']);
for (const [group, sounds] of [['effects', effects], ['scores', scores]] as const) {
  for (const sound of Object.keys(sounds) as Sound[]) {
    button(group, sound, () => host?.play(sound, notebookSounds.has(sound) ? 'ui' : {}));
  }
}
button('effects', 'PA broadcast', () => host?.broadcast());
for (const direction of ['purser', 'approaching', 'leaving'] as const) {
  button('effects', 'Steel steps · ' + direction, () => host?.footsteps('steel', direction));
}
const power = get<HTMLButtonElement>('power');
const stop = get<HTMLButtonElement>('stop');
const tour = get<HTMLButtonElement>('walk');
const desk = get<HTMLFieldSetElement>('desk');
power.onclick = async () => {
  power.disabled = true;
  try {
    host = await AudioHost.unlock();
    move();
    initialize.forEach(update => update());
    desk.disabled = stop.disabled = tour.disabled = false;
    status.value = 'Monitoring';
  } catch (error) {
    status.value = String(error);
    power.disabled = false;
  }
};
tour.onclick = () => {
  if (!host) return;
  desk.disabled = tour.disabled = true;
  status.value = 'Walk through the night';
  walk(host, host.context.currentTime + 0.6);
  finish = setTimeout(() => {
    desk.disabled = tour.disabled = false;
    zone.value = 'vehicle';
    positions();
    initialize.forEach(update => update());
    status.value = 'Vehicle deck';
  }, 120600);
};
stop.onclick = async () => {
  clearTimeout(finish);
  desk.disabled = tour.disabled = stop.disabled = true;
  await host?.dispose();
  host = undefined;
  power.disabled = false;
  status.value = 'Desk offline';
};
