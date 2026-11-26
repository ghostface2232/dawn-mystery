import atlas from '../content/scenes/ship.json';
import type { Place, SpotId, ZoneId } from '../contracts/sim';

export type Point = [number, number];
interface Anchor {
  x: number;
  y: number;
  scale: number;
  facing: number;
}
interface View {
  anchors?: Anchor[];
  at: Point;
  concealedFrom: SpotId[];
  plate?: string;
  zoom: number;
  distantView?: { at: Point; zoom: number; origin?: Point };
  objects: Record<string, Point>;
  /** Where sibling spots and the exit sit on this view's own plate, when it has one. */
  waypoints?: Partial<Record<SpotId, Point>>;
  exitAt?: Point;
}
interface Compartment {
  plate: string;
  draft: boolean;
  projection?: string;
  audioZone: ZoneId;
  anchors?: Anchor[];
  exits: ZoneId[];
  exitAt: Point;
  /** Fixed desks of the purser's office, keyed by the screen each one opens. */
  stations?: Record<string, Point>;
  spots: Partial<Record<SpotId, View>>;
}
export const zones = atlas.zones as unknown as Record<ZoneId, Compartment>;
export const figures = atlas.figures;
export const anchors = atlas.anchors;
export function sceneAt(place: Place) {
  const zone = zones[place.zone];
  const view = zone.spots[place.spot]!;
  return { zone, view, plate: view.plate ?? zone.plate };
}
