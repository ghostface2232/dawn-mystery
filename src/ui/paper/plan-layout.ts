import type { Camera, ZoneId } from '../../contracts/sim';

/**
 * General arrangement of the ferry as drawn in the purser's notebook: four
 * decks seen from above, bow to the right, port at the top. Units are those of
 * the drawing's viewBox (200 x 84, the notebook spread with a gutter in the
 * middle); each deck is drawn inside its own frame.
 */

export interface DeckFrame {
  deck: number;
  /** Top-left corner of the deck's hull on the sheet. */
  x: number;
  y: number;
  /** Hull length and beam. */
  length: number;
  beam: number;
}

export interface RoomShape {
  id: ZoneId;
  /** Position inside the deck frame, from the stern and from the port side. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Where the name is lettered, relative to the room's centre. */
  labelDx?: number;
  labelDy?: number;
  /** Open deck rather than an enclosed compartment: drawn with a lighter line. */
  open?: boolean;
  /** Letter the name in the smaller size. */
  small?: boolean;
}

export interface StairShape {
  deck: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Treads run across the stair; 'x' means the stair climbs along the ship. */
  along: 'x' | 'y';
}

export interface CameraShape {
  camera: Camera;
  deck: number;
  x: number;
  y: number;
  /** Direction the lens faces, in degrees clockwise from the bow. */
  facing: number;
}

export const sheet = { width: 200, height: 84 };

export const frames: DeckFrame[] = [
  { deck: 3, x: 5, y: 7, length: 84, beam: 25 },
  { deck: 2, x: 5, y: 47, length: 84, beam: 25 },
  { deck: 1, x: 111, y: 7, length: 84, beam: 25 },
  { deck: 0, x: 111, y: 47, length: 84, beam: 25 },
];

export const rooms: RoomShape[] = [
  // Deck 3: first-class cabins, lounge, open decks.
  { id: 'stern', x: 2, y: 3, width: 14, height: 19, open: true, labelDx: 2.2, small: true },
  { id: 'port', x: 16, y: 1.5, width: 44, height: 4, open: true },
  { id: '301', x: 18, y: 5.5, width: 10.5, height: 8 },
  { id: '302', x: 28.5, y: 5.5, width: 10.5, height: 8 },
  { id: '303', x: 39, y: 5.5, width: 10.5, height: 8 },
  { id: '304', x: 49.5, y: 5.5, width: 10.5, height: 8 },
  { id: 'corridor', x: 18, y: 13.5, width: 42, height: 4.5 },
  { id: 'starboard', x: 21.5, y: 19.5, width: 38.5, height: 4, open: true },
  { id: 'stairs', x: 16, y: 19.5, width: 5.5, height: 4, open: true, labelDx: 3.5, labelDy: 7.4, small: true },
  { id: 'lounge', x: 60, y: 5.5, width: 14, height: 14, labelDx: 1.6, labelDy: -3 },

  // Deck 2: passengers.
  { id: 'passage-port', x: 12, y: 1.5, width: 54, height: 4, open: true },
  { id: 'dorm', x: 14, y: 5.5, width: 24, height: 14 },
  { id: 'store', x: 38, y: 5.5, width: 14, height: 14 },
  { id: 'landing', x: 52, y: 5.5, width: 15, height: 14, labelDy: -2.4 },
  { id: 'karaoke', x: 67, y: 5.5, width: 10, height: 14, small: true },
  { id: 'passage-starboard', x: 12, y: 19.5, width: 54, height: 4, open: true },

  // Deck 1: crew and administration.
  { id: 'crew-cabins', x: 12, y: 4.5, width: 17, height: 7.5 },
  { id: 'crew-lounge', x: 29, y: 4.5, width: 15, height: 7.5 },
  { id: 'back-stair', x: 44, y: 4.5, width: 6, height: 7.5, labelDy: -9.8, small: true },
  { id: 'office', x: 50, y: 4.5, width: 14, height: 7.5 },
  { id: 'server', x: 64, y: 4.5, width: 12, height: 7.5 },
  { id: 'crew-hall', x: 12, y: 12, width: 64, height: 4.5 },

  // Vehicle deck.
  { id: 'vehicle', x: 6, y: 3.5, width: 66, height: 18 },
];

export const stairs: StairShape[] = [
  { deck: 3, x: 16.6, y: 20, width: 4.3, height: 3, along: 'x' },
  { deck: 3, x: 61, y: 13.2, width: 3.6, height: 5.6, along: 'y' },
  { deck: 2, x: 12.6, y: 20, width: 4.3, height: 3, along: 'x' },
  { deck: 2, x: 53, y: 12.8, width: 3.6, height: 6, along: 'y' },
  { deck: 2, x: 62.6, y: 13.2, width: 3.6, height: 5.6, along: 'y' },
  { deck: 1, x: 45, y: 5.3, width: 4, height: 6, along: 'y' },
];

/** The four fixed cameras the office monitor shows. */
export const cameras: CameraShape[] = [
  { camera: 1, deck: 3, x: 61.4, y: 6.8, facing: 55 },
  { camera: 2, deck: 2, x: 50.6, y: 16.8, facing: -40 },
  { camera: 3, deck: 2, x: 30, y: 20.3, facing: 180 },
  { camera: 4, deck: 1, x: 70, y: 13, facing: 0 },
];

/** Things a careful draughtsman would also mark. */
export const fixtures = {
  /** The bank of sixteen life-jacket lockers and the pillar in front of it, on the landing. */
  lockers: { deck: 2, x: 58.4, y: 6.2, width: 8, height: 2.3 },
  pillar: { deck: 2, x: 59.6, y: 12.6, size: 1.4 },
  /** Crew-only working end of the stern. */
  crewEnd: { deck: 3, x: 2, y: 3, width: 4.5, height: 19 },
  /** Hydraulic watertight door between the crew passage and the vehicle deck. */
  watertightDoor: { deck: 1, x: 76, y: 12.4, width: 1.6, height: 3.7 },
  /** Lorries on the vehicle deck. */
  lorries: [
    { x: 10, y: 5.6, width: 16, height: 4.6 },
    { x: 30, y: 5.6, width: 16, height: 4.6 },
    { x: 50, y: 5.6, width: 16, height: 4.6 },
    { x: 14, y: 14.8, width: 16, height: 4.6 },
    { x: 36, y: 14.8, width: 16, height: 4.6 },
  ],
};

export function frameOf(deck: number): DeckFrame {
  return frames.find((frame) => frame.deck === deck)!;
}

export function roomOf(id: ZoneId): RoomShape {
  return rooms.find((room) => room.id === id)!;
}
