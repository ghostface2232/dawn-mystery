import type { CharacterId, VoyageLog, Zone } from '../contracts/sim';
import { names, u } from '../content/ui';
import { clock } from './host';

interface Props {
  tracks: VoyageLog['tracks'];
  ship: Zone[];
  people: CharacterId[];
  time: number;
  end: number;
  select: (time: number) => void;
}
export function TrackChart({ tracks, ship, people, time, end, select }: Props) {
  const start = -70;
  return (
    <div class="tracks">
      <div class="ruler">
        <small>{u.track}</small>
        <span>{clock(start)}</span>
        <span>{clock(end)}</span>
      </div>
      {people.map((id) => (
        <div class="trackrow" key={id}>
          <small>{names[id]}</small>
          <div class="trackband">
            {tracks[id].map((frame, i) => {
              const until = tracks[id][i + 1]?.t ?? end;
              if (until <= frame.t || frame.t > end) return null;
              const zone = ship.find((z) => z.id === frame.zone);
              return (
                <button
                  key={i}
                  onClick={() => select(Math.floor(frame.t))}
                  title={names[id] + ' · ' + clock(frame.t) + ' · ' + zone?.label}
                  style={{
                    left: ((frame.t - start) / (end - start)) * 100 + '%',
                    width: ((until - frame.t) / (end - start)) * 100 + '%',
                    top: (3 - (zone?.deck ?? 0)) * 4 + 'px',
                  }}
                />
              );
            })}
            <i style={{ left: ((time - start) / (end - start)) * 100 + '%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}
