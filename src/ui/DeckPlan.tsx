import { u } from '../content/ui';
import { gameText } from '../content/ui/game';
import atlas from '../content/scenes/ship.json';
import { useUi } from './context';

export function DeckPlan({ navigate = false }: { navigate?: boolean }) {
  const { host, run, open } = useUi();
  const current = host.snapshot.value.purser.zone;
  const exits = host.ship.find(zone => zone.id === current)?.exits;
  const places = host.ship.map((zone, index) => ({ ...zone, number: index + 1 }));
  return <figure class="deck-plan">
    <div class="deck-drawing">
      <img src="/assets/ui/chart.webp" alt="" />
      {places.map(place => {
        const [x, y] = atlas.plan[place.id];
        return <span key={place.id} data-place={place.id} aria-hidden="true"
          class={place.id === current ? 'current' : undefined}
          style={{ left: x + '%', top: y + '%' }}>{place.number}</span>;
      })}
    </div>
    <figcaption>{u.plan}</figcaption>
    {[3, 2, 1, 0].map(deck => <div class="deck-strip">
      <b>{deck ? deck + u.deck : u.deck0}</b>
      {places.filter(zone => zone.deck === deck).map(zone => {
        const locked = zone.id === 'vehicle' && !host.snapshot.value.vehicleOpen;
        return <button key={zone.id} data-place-key={zone.id}
          disabled={!navigate || locked || (host.longDistanceTravel ? zone.id === current : exits?.[zone.id] === undefined)}
          aria-current={zone.id === current ? 'location' : undefined}
          onClick={async () => {
            await run({ type: 'move', zone: zone.id });
            if (!host.snapshot.value.verdict) open('hud');
          }}><span class="deck-key">{zone.number}</span> {zone.label}{locked ? ' · ' + gameText.vehicleOpens : ''}</button>;
      })}
    </div>)}
  </figure>;
}
