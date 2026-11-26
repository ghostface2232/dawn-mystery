import { u } from '../content/ui';
import { gameText } from '../content/ui/game';
import { planText } from '../content/ui/plan';
import type { ZoneId } from '../contracts/sim';
import { useUi } from './context';
import { ShipPlan } from './paper/ShipPlan';

export function DeckPlan({ navigate = false }: { navigate?: boolean }) {
  const { host, run, open } = useUi();
  const current = host.snapshot.value.purser.zone;
  const exits = host.ship.find(zone => zone.id === current)?.exits;
  const locked = (zone: ZoneId) => zone === 'vehicle' && !host.snapshot.value.vehicleOpen;
  const reachable = (zone: ZoneId) => navigate && !locked(zone) &&
    (host.longDistanceTravel ? zone !== current : exits?.[zone] !== undefined);

  async function visit(zone: ZoneId) {
    await run({ type: 'move', zone });
    if (!host.snapshot.value.verdict) open('hud');
  }

  return <figure class="deck-plan">
    <div class="deck-drawing">
      <ShipPlan
        ship={host.ship}
        text={planText}
        current={current}
        reachable={reachable}
        note={zone => locked(zone) ? gameText.vehicleOpens : undefined}
        onVisit={zone => void visit(zone)}
      />
    </div>
    <figcaption class="hand pencil">{u.plan}</figcaption>
    {/* The lettered index repeats the drawing for keyboard and screen-reader use. */}
    <div class="deck-index">
      {[3, 2, 1, 0].map(deck => <div class="deck-strip">
        <b class="printed">{deck ? deck + u.deck : u.deck0}</b>
        {host.ship.filter(zone => zone.deck === deck).map(zone => (
          <button key={zone.id} data-place-key={zone.id} class="hand"
            disabled={!reachable(zone.id)}
            aria-current={zone.id === current ? 'location' : undefined}
            onClick={() => void visit(zone.id)}>
            {zone.label}{locked(zone.id) ? ' · ' + gameText.vehicleOpens : ''}
          </button>
        ))}
      </div>)}
    </div>
  </figure>;
}
