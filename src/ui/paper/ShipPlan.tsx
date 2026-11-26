import type { ComponentChildren } from 'preact';
import type { Zone, ZoneId } from '../../contracts/sim';
import { cameras, fixtures, frameOf, frames, rooms, sheet, stairs } from './plan-layout';
import type { DeckFrame } from './plan-layout';
import { box, hatch, line, loop, polyline, smooth } from './rough';
import type { Point } from './rough';

export interface PlanText {
  /** Sheet title, e.g. the ship's name and "general arrangement". */
  title: string;
  /** Name of each deck, by deck number. */
  decks: Record<number, string>;
  bow: string;
  stern: string;
  cameraPrefix: string;
  lockers: string;
  crewOnly: string;
  watertightDoor: string;
  scale: string;
}

interface Props {
  ship: Zone[];
  text: PlanText;
  current?: ZoneId;
  /** Rooms the purser may go to from here; others are drawn but not offered. */
  reachable?: (zone: ZoneId) => boolean;
  /** Suffix lettered after a room's name, e.g. the hour a sealed deck opens. */
  note?: (zone: ZoneId) => string | undefined;
  onVisit?: (zone: ZoneId) => void;
  /** Extra marks drawn over the plan in sheet coordinates (tracks, people). */
  children?: ComponentChildren;
}

/** Centre of a room on the sheet, for marks drawn over the plan. */
export function roomCentre(ship: Zone[], id: ZoneId): Point {
  const zone = ship.find((candidate) => candidate.id === id)!;
  const frame = frameOf(zone.deck);
  const room = rooms.find((candidate) => candidate.id === id)!;
  return [frame.x + room.x + room.width / 2, frame.y + room.y + room.height / 2];
}

function hullPath(frame: DeckFrame): string {
  const { x, y, length, beam } = frame;
  const shoulder = x + length - 17;
  const sides = polyline(
    [[shoulder, y], [x + 2.4, y], [x, y + 2.6], [x, y + beam - 2.6], [x + 2.4, y + beam], [shoulder, y + beam]],
    'hull' + frame.deck,
    1.2,
  );
  const bow = smooth([
    [shoulder, y],
    [x + length - 7, y + beam * 0.16],
    [x + length, y + beam / 2],
    [x + length - 7, y + beam * 0.84],
    [shoulder, y + beam],
  ]);
  return sides + bow;
}

function treads(stair: (typeof stairs)[number], frame: DeckFrame): string {
  const x = frame.x + stair.x;
  const y = frame.y + stair.y;
  let path = box(x, y, stair.width, stair.height, 'stair' + x + y, 0.6);
  const steps = 5;
  for (let step = 1; step < steps; step++) {
    const seed = 'tread' + x + y + step;
    path += stair.along === 'x'
      ? line([x + (stair.width * step) / steps, y], [x + (stair.width * step) / steps, y + stair.height], seed, 0.4)
      : line([x, y + (stair.height * step) / steps], [x + stair.width, y + (stair.height * step) / steps], seed, 0.4);
  }
  return path;
}

function cameraCone(x: number, y: number, facing: number): string {
  const reach = 5.2;
  const spread = 26;
  const point = (angle: number, distance: number): Point => [
    x + Math.cos((angle * Math.PI) / 180) * distance,
    y + Math.sin((angle * Math.PI) / 180) * distance,
  ];
  const left = point(facing - spread, reach);
  const right = point(facing + spread, reach);
  return `M${x} ${y}L${left[0].toFixed(2)} ${left[1].toFixed(2)}M${x} ${y}L${right[0].toFixed(2)} ${right[1].toFixed(2)}`;
}

/**
 * The ship's general arrangement, drawn in ink from the simulation's own
 * list of compartments, so the plan can never disagree with the ship.
 */
export function ShipPlan({ ship, text, current, reachable, note, onVisit, children }: Props) {
  const deckOf = (id: ZoneId) => ship.find((zone) => zone.id === id)!.deck;
  const labelOf = (id: ZoneId) => ship.find((zone) => zone.id === id)!.label;

  return (
    <svg class="ship-plan" viewBox={`0 0 ${sheet.width} ${sheet.height}`} role="group" aria-label={text.title}>
      <g class="plan-ink">
        {frames.map((frame) => (
          <g key={frame.deck} class="plan-deck">
            <path class="plan-hull" d={hullPath(frame)} />
            <text class="plan-deck-name" x={frame.x} y={frame.y - 2.4}>{text.decks[frame.deck]}</text>
            <path class="plan-fine" d={line([frame.x, frame.y - 1.2], [frame.x + 30, frame.y - 1.2], 'rule' + frame.deck, 0.5)} />
            <text class="plan-note" x={frame.x + frame.length - 1} y={frame.y - 2.4} text-anchor="end">{text.bow} →</text>
          </g>
        ))}

        {rooms.map((room) => {
          const frame = frameOf(deckOf(room.id));
          const x = frame.x + room.x;
          const y = frame.y + room.y;
          const go = reachable?.(room.id) ?? false;
          const here = room.id === current;
          const name = labelOf(room.id) + (note?.(room.id) ? ' · ' + note(room.id) : '');
          const narrow = room.small ?? room.width < 9;
          return (
            <g
              key={room.id}
              class={'plan-room' + (room.open ? ' open' : '') + (go ? ' go' : '') + (here ? ' here' : '')}
              data-place={room.id}
              role={go ? 'button' : undefined}
              tabIndex={go ? 0 : undefined}
              aria-label={name}
              onClick={go ? () => onVisit?.(room.id) : undefined}
              onKeyDown={go ? (event) => { if (event.key === 'Enter' || event.key === ' ') onVisit?.(room.id); } : undefined}
            >
              <rect class="plan-hit" x={x} y={y} width={room.width} height={room.height} />
              <path class="plan-wall" d={box(x, y, room.width, room.height, 'room' + room.id, room.open ? 0.7 : 1)} />
              <text
                class={'plan-label' + (narrow ? ' small' : '')}
                x={x + room.width / 2 + (room.labelDx ?? 0)}
                y={y + room.height / 2 + (room.labelDy ?? 0)}
                text-anchor="middle"
                dominant-baseline="central"
              >
                {name}
              </text>
              {here && (
                  <path class="plan-here" d={loop(x + room.width / 2 + (room.labelDx ?? 0), y + room.height / 2 + (room.labelDy ?? 0), Math.min(room.width * 0.46, name.length * 1.05 + 1.6), 2.3, 'here' + room.id)} pathLength="1" />
              )}
            </g>
          );
        })}

        {stairs.map((stair) => (
          <path key={'stair' + stair.deck + stair.x + stair.y} class="plan-fine" d={treads(stair, frameOf(stair.deck))} />
        ))}

        {cameras.map((item) => {
          const frame = frameOf(item.deck);
          const x = frame.x + item.x;
          const y = frame.y + item.y;
          return (
            <g key={item.camera} class="plan-camera">
              <path class="plan-fine dashed" d={cameraCone(x, y, item.facing)} />
              <circle cx={x} cy={y} r="0.85" />
              <text class="plan-note" x={x + 1.4} y={y - 1.2}>{text.cameraPrefix} {item.camera}</text>
            </g>
          );
        })}

        <Fixtures text={text} />

        <g class="plan-title">
          <path class="plan-fine" d={box(159, 76, 36, 6, 'titleblock', 0.6)} />
          <text class="plan-deck-name" x="161" y="80.2">{text.title}</text>
          <path class="plan-fine" d={line([111, 79], [131, 79], 'scalebar', 0.4) + line([111, 78.2], [111, 79.8], 's0', 0.2) + line([121, 78.2], [121, 79.8], 's1', 0.2) + line([131, 78.2], [131, 79.8], 's2', 0.2)} />
          <text class="plan-note" x="133" y="79.7">{text.scale}</text>
        </g>
      </g>
      {children}
    </svg>
  );
}

function Fixtures({ text }: { text: PlanText }) {
  const deck2 = frameOf(2);
  const deck3 = frameOf(3);
  const deck1 = frameOf(1);
  const hold = frameOf(0);
  const lockers = fixtures.lockers;
  const lockerX = deck2.x + lockers.x;
  const lockerY = deck2.y + lockers.y;
  let lockerPath = box(lockerX, lockerY, lockers.width, lockers.height, 'lockers', 0.5);
  for (let column = 1; column < 4; column++) {
    const x = lockerX + (lockers.width * column) / 4;
    lockerPath += line([x, lockerY], [x, lockerY + lockers.height], 'lockercol' + column, 0.3);
  }
  const pillar = fixtures.pillar;
  const crewEnd = fixtures.crewEnd;
  const door = fixtures.watertightDoor;
  return (
    <g class="plan-fixtures">
      <path class="plan-fine" d={lockerPath} />
      <text class="plan-note" x={lockerX + lockers.width / 2} y={lockerY - 1.2} text-anchor="middle">{text.lockers}</text>
      <rect class="plan-solid" x={deck2.x + pillar.x} y={deck2.y + pillar.y} width={pillar.size} height={pillar.size} />

      <path class="plan-hatch" d={hatch(deck3.x + crewEnd.x, deck3.y + crewEnd.y, crewEnd.width, crewEnd.height, 1.1, 'crewend')} />
      <text class="plan-note" x={deck3.x + crewEnd.x + crewEnd.width / 2} y={deck3.y + crewEnd.y + crewEnd.height + 2} text-anchor="middle">{text.crewOnly}</text>

      <rect class="plan-solid" x={deck1.x + door.x} y={deck1.y + door.y} width={door.width} height={door.height} />
      <text class="plan-note" x={deck1.x + door.x + 2.4} y={deck1.y + door.y + door.height / 2 + 0.6}>{text.watertightDoor}</text>

      {fixtures.lorries.map((lorry, index) => (
        <path key={index} class="plan-fine" d={box(hold.x + lorry.x, hold.y + lorry.y, lorry.width, lorry.height, 'lorry' + index, 0.7) + line([hold.x + lorry.x + lorry.width - 4, hold.y + lorry.y], [hold.x + lorry.x + lorry.width - 4, hold.y + lorry.y + lorry.height], 'cab' + index, 0.4)} />
      ))}
    </g>
  );
}
