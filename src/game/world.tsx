import { useEffect, useRef } from 'preact/hooks';
import type { CharacterId, Place, SpotId } from '../contracts/sim';
import { names, u } from '../content/ui';
import { useUi } from '../ui/context';
import { Portrait } from '../ui/Portrait';
import { gameText } from '../content/ui/game';
import { anchors, figures, sceneAt } from './scenery';
import { distant, host, poses } from './host';

function Projection({ gap }: { gap: boolean }) {
  const slot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = slot.current!;
    void import('./projection').then(module => {
      if (element.isConnected) return module.project(element, gap);
    }).catch(console.warn);
  }, [gap]);
  return <div ref={slot} class="projection"/>;
}

export function World() {
  const { open, run, record } = useUi();
  const s = host.snapshot.value;
  const { zone, view, plate } = sceneAt(s.purser);
  const framing = distant.value && view.distantView ? view.distantView : view;
  const current = host.ship.find(room => room.id === s.purser.zone)!;
  const people = (Object.keys(s.people) as CharacterId[]).filter(id => s.people[id].zone === current.id);
  const targets = host.interactables.filter(obj => obj.zone === current.id && (obj.spot === current.id || obj.spot === s.purser.spot));
  const move = (place: Place) => run({ type: 'move', ...place });
  const spots = current.spots.filter(spot => spot.id !== s.purser.spot && spot.id !== current.id);
  return <>
    <section class="scene" data-roll={host.preferences.value.roll} key={current.id + '/' + s.purser.spot}
      onPointerMove={event => {
        const strength = host.preferences.value.sensitivity / 50;
        event.currentTarget.style.setProperty('--look', ((event.clientX / innerWidth - .5) * 18 * strength) + 'px');
      }}>
      <div class="scene-plate" style={{ backgroundImage: 'url(' + plate + ')', backgroundPosition: framing.at.join('% ') + '%', scale: String(framing.zoom) }}/>
      {zone.projection && <Projection gap={s.purser.spot === '301-gap'}/>}
      {!zone.projection && <div class="near-layer" style={{ backgroundImage: 'url(' + plate + ')', backgroundPosition: framing.at.join('% ') + '%', scale: String(framing.zoom) }}/>}
      <div class="scene-shade"/>
      {people.map((id, index) => {
        const actor = s.people[id];
        const anchor = view.anchors?.[index] ?? zone.anchors?.[index] ?? anchors[index]!;
        const mark = actor.spot !== current.id && actor.spot !== s.purser.spot ? zone.spots[actor.spot] : undefined;
        const x = mark?.at[0] ?? anchor.x;
        const y = mark ? Math.min(90, Math.max(76, mark.at[1] + 16)) : anchor.y;
        const pose = poses.value[id] ?? (s.people[id].alertness ? 'defensive' : 'neutral');
        return <button key={id} class="figure" data-person={id} aria-label={names[id]}
          style={{ left: x + '%', top: y + '%', height: anchor.scale + 'vh', '--facing': anchor.facing }}
          onClick={() => {
            host.focus.value = { kind: 'person', id, label: names[id] };
            open('person');
          }}>
          {pose === 'neutral' || pose === 'relieved' ? <img src={figures[id].plate} alt=""/> : <Portrait who={id} pose={pose}/>}
          <span>{names[id]}</span>
        </button>;
      })}
      {view.distantView && <button class="mark" style={{ left: '18%', top: '59%' }}
        onClick={() => { distant.value = !distant.value; }}>{distant.value ? gameText.leanIn : gameText.stepBack}</button>}
      {spots.map(spot => {
        const at = zone.spots[spot.id]!.at;
        const locker = /^[A-D]-/.test(spot.id);
        return <button class="mark waypoint" data-spot={spot.id} key={spot.id}
          style={{ left: at[0] + '%', top: at[1] + '%' }}
          aria-label={spot.label} onClick={() => move({ zone: current.id, spot: spot.id })}>
          <i/> {locker ? spot.id : spot.label}
        </button>;
      })}
      {targets.map(obj => {
        const at = view.objects[obj.id] ?? zone.spots[current.id]!.objects[obj.id]!;
        return <button data-object={obj.id} key={obj.id} class="mark"
          onPointerEnter={() => { host.focus.value = { kind: 'object', id: obj.id, label: obj.label }; }}
          style={{ left: at[0] + '%', top: at[1] + '%' }}
          onClick={async () => {
            host.focus.value = { kind: 'object', id: obj.id, label: obj.label };
            const events = await run({ type: 'inspect', id: obj.id });
            const inspection = events.find(event => event.type === 'inspection');
            if (inspection && !host.snapshot.value.verdict) {
              record.value = inspection.text;
              open('record');
            }
          }}><i/> {obj.label}</button>;
      })}
      {current.id === 'office' && (['cctv', 'broadcast', 'report', 'wait'] as const).map((screen, i) =>
        <button class="mark" data-station={screen} style={{ left: [38, 68, 57, 86][i] + '%', top: [40, 68, 87, 45][i] + '%' }}
          onClick={() => open(screen)}><i/> {u[screen]}</button>)}
    </section>
    <div class="travel">
      <button onClick={() => open('map')}>{u.plan}</button>
      <details class="scene-exit" key={current.id} style={{ left: zone.exitAt[0] + 'vw', top: zone.exitAt[1] + 'vh' }}>
        <summary>↗　{u.zones}</summary><div>
        {zone.exits.map(id => {
          const room = host.ship.find(room => room.id === id)!;
          return room.spots.filter(spot => spot.id === id || spot.concealedFrom.length).map(spot =>
            <button data-travel={spot.id === id ? id : id + '/' + spot.id}
              onClick={() => move({ zone: id, spot: spot.id })}>{spot.label}　↗</button>);
        })}
      </div></details>
      {s.purser.spot !== current.id && <button data-spot={current.id} onClick={() => move({ zone: current.id, spot: current.id as SpotId })}>↶　{current.label}</button>}
    </div>
  </>;
}
