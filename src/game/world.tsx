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
  const { open, run } = useUi();
  const s = host.snapshot.value;
  const { zone, view, plate } = sceneAt(s.purser);
  const exitAt = view.exitAt ?? zone.exitAt;
  const framing = distant.value && view.distantView ? view.distantView : view;
  const origin = distant.value ? view.distantView?.origin : undefined;
  const framingStyle = {
    backgroundImage: 'url(' + plate + ')',
    backgroundPosition: framing.at.join('% ') + '%',
    transformOrigin: origin && origin.join('% ') + '%',
    scale: String(framing.zoom),
  };
  const current = host.ship.find(room => room.id === s.purser.zone)!;
  const overlooksLockers = current.id === 'landing' && !!view.distantView;
  const atPillar = s.purser.spot === 'pillar';
  const lockersOutOfSight = overlooksLockers && distant.value;
  const isLocker = (id: string) => /^[A-D]-[1-4]$/.test(id);
  const people = (Object.keys(s.people) as CharacterId[]).filter(id =>
    s.people[id].zone === current.id && !(lockersOutOfSight && isLocker(s.people[id].spot)));
  const targets = host.interactables.filter(obj => obj.zone === current.id &&
    (obj.spot === current.id || obj.spot === s.purser.spot) && !(lockersOutOfSight && obj.id === 'lockerTrace'));
  const move = (place: Place) => run({ type: 'move', ...place });
  const spots = current.spots.filter(spot =>
    spot.id !== s.purser.spot && spot.id !== current.id && !(lockersOutOfSight && isLocker(spot.id)));
  return <>
    <section class="scene" data-view={s.purser.spot} data-roll={host.preferences.value.roll} key={current.id + '/' + s.purser.spot}
      onPointerMove={event => {
        const strength = host.preferences.value.sensitivity / 50;
        event.currentTarget.style.setProperty('--look', ((event.clientX / innerWidth - .5) * 18 * strength) + 'px');
      }}>
      <div class="scene-plate" style={framingStyle}/>
      {zone.projection && <Projection gap={s.purser.spot === '301-gap'}/>}
      {!zone.projection && <div class="near-layer" style={framingStyle}/>}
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
          onClick={event => {
            host.focus.value = { kind: 'person', id, label: names[id] };
            open('person', event.currentTarget);
          }}>
          {pose === 'neutral' || pose === 'relieved' ? <img src={figures[id].plate} alt=""/> : <Portrait who={id} pose={pose}/>}
          <span>{names[id]}</span>
        </button>;
      })}
      {view.distantView && <div class={overlooksLockers ? 'railing-choice' : undefined}>
        {overlooksLockers && <p role="status">
          {distant.value ? gameText.railingDistant : atPillar ? gameText.pillarView : gameText.railingView}
        </p>}
        <button class={overlooksLockers ? undefined : 'mark'} style={overlooksLockers ? undefined : { left: '18%', top: '59%' }}
          onClick={() => {
            distant.value = !distant.value;
            if (distant.value && overlooksLockers && host.focus.value?.kind === 'object' &&
                host.focus.value.id === 'lockerTrace') host.focus.value = null;
          }}>
          {overlooksLockers
            ? distant.value ? atPillar ? gameText.pillarReturn : gameText.railingReturn : gameText.railingStepBack
            : distant.value ? gameText.leanIn : gameText.stepBack}
        </button>
      </div>}
      {spots.map(spot => {
        const at = view.waypoints?.[spot.id] ?? zone.spots[spot.id]!.at;
        const locker = isLocker(spot.id);
        const gateNote = spot.id === 'door' && current.id === 'crew-hall' && !s.vehicleOpen ? ' · ' + gameText.vehicleOpens : '';
        return <button class="mark waypoint" data-spot={spot.id} key={spot.id}
          style={{ left: at[0] + '%', top: at[1] + '%' }}
          aria-label={spot.label + gateNote} onClick={() => move({ zone: current.id, spot: spot.id })}>
          <i/> {locker ? spot.id : spot.label + gateNote}
        </button>;
      })}
      {targets.map(obj => {
        const at = view.objects[obj.id] ?? zone.spots[current.id]!.objects[obj.id]!;
        return <button data-object={obj.id} key={obj.id} class="mark"
          onPointerEnter={() => { host.focus.value = { kind: 'object', id: obj.id, label: obj.label }; }}
          style={{ left: at[0] + '%', top: at[1] + '%' }}
          onClick={event => {
            host.focus.value = { kind: 'object', id: obj.id, label: obj.label };
            void run({ type: 'inspect', id: obj.id }, event.currentTarget);
          }}><i/> {obj.label}</button>;
      })}
      {zone.stations && (['cctv', 'broadcast', 'report', 'wait'] as const).map(screen => {
        const at = zone.stations![screen]!;
        return <button class="mark" data-station={screen} style={{ left: at[0] + '%', top: at[1] + '%' }}
          onClick={event => open(screen, event.currentTarget)}><i/> {u[screen]}</button>;
      })}
    </section>
    <div class="travel">
      <button onClick={event => open('map', event.currentTarget)}>{u.plan}</button>
      <details class={exitAt[1] > 50 ? 'scene-exit rises' : 'scene-exit'} key={current.id + '/' + s.purser.spot}
        style={{ left: exitAt[0] + 'vw', top: exitAt[1] + 'vh' }}>
        <summary>↗　{u.zones}</summary><div>
        {zone.exits.map(id => {
          const room = host.ship.find(room => room.id === id)!;
          return room.spots.filter(spot => spot.id === id || spot.concealedFrom.length).map(spot =>
            <button data-travel={spot.id === id ? id : id + '/' + spot.id}
              onClick={() => move({ zone: id, spot: spot.id })}>
              {spot.label}{id === 'vehicle' && !s.vehicleOpen ? ' · ' + gameText.vehicleOpens : ''}　↗
            </button>);
        })}
      </div></details>
      {s.purser.spot !== current.id && <button data-spot={current.id} onClick={() => move({ zone: current.id, spot: current.id as SpotId })}>↶　{current.label}</button>}
    </div>
  </>;
}
