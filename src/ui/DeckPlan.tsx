import { u } from '../content/ui';
import { useUi } from './context';

export function DeckPlan({ navigate = false }: { navigate?: boolean }) {
  const { host, run, open } = useUi();
  const current = host.snapshot.value.purser.zone;
  const exits = host.ship.find(zone => zone.id === current)?.exits;
  return <figure class="deck-plan">
    <img src="/assets/ui/chart.webp" alt={u.plan} />
    <figcaption>{u.plan}</figcaption>
    {[3, 2, 1, 0].map(deck => <div class="deck-strip">
      <b>{deck ? deck + u.deck : u.deck0}</b>
      {host.ship.filter(zone => zone.deck === deck).map(zone =>
        <button disabled={!navigate || (host.longDistanceTravel ? zone.id === current || zone.id === 'vehicle' && !host.snapshot.value.vehicleOpen : exits?.[zone.id] === undefined)}
          aria-current={zone.id === current ? 'location' : undefined}
          onClick={async () => {
            await run({ type: 'move', zone: zone.id });
            if (!host.snapshot.value.verdict) open('hud');
          }}>{zone.label}</button>)}
    </div>)}
  </figure>;
}
