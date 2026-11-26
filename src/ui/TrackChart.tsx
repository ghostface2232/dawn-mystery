import type { CharacterId, VoyageLog, Zone } from '../contracts/sim';
import { names, u } from '../content/ui';

interface Props {
  tracks: VoyageLog['tracks'];
  ship: Zone[];
  people: CharacterId[];
  time: number;
  selected: CharacterId;
  select: (person: CharacterId) => void;
}

export function TrackChart({ tracks, ship, people, time, selected, select }: Props) {
  function point(id: string, lane: number) {
    const compartment = ship.find(zone => zone.id === id)!;
    const deck = ship.filter(zone => zone.deck === compartment.deck);
    const index = deck.indexOf(compartment);
    return {
      x: 12 + 75 * (index + .5) / deck.length + lane * .35,
      y: 31 + (3 - compartment.deck) * 14 + lane * .9,
    };
  }

  return <figure class="ship-tracks">
    <img src="/assets/ui/chart.webp" alt={u.plan}/>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {people.map((person, lane) => {
        const points = tracks[person].filter(frame => frame.t <= time)
          .map(frame => point(frame.zone, lane));
        return <polyline points={points.map(p => p.x + ',' + p.y).join(' ')}
          class={person === selected ? 'selected' : ''}/>;
      })}
    </svg>
    {people.map((person, lane) => {
      const frame = tracks[person].findLast(frame => frame.t <= time);
      if (!frame) return null;
      const p = point(frame.zone, lane);
      return <button style={{ left: p.x + '%', top: p.y + '%' }}
        aria-pressed={person === selected} onClick={() => select(person)}
        title={names[person]}>{lane + 1}</button>;
    })}
  </figure>;
}
