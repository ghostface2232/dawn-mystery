/**
 * Hand-drawn SVG paths. Every shape is deterministic for a given seed, so a
 * line drawn on the page does not wriggle between renders.
 */

export type Point = readonly [number, number];

/** Small seeded generator (mulberry32) returning values in [0, 1). */
export function seeded(seed: string | number): () => number {
  let state = typeof seed === 'number' ? seed >>> 0 : hash(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index++) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * One pen stroke between two points: a shallow curve whose ends overshoot or
 * fall short by a hair, the way a ruled line drawn by hand does.
 */
export function stroke(from: Point, to: Point, random: () => number, wobble = 1): string {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const sway = Math.min(length * 0.012, 1.6) * wobble;
  const jitter = () => (random() - 0.5) * 2;
  const overshoot = Math.min(length * 0.02, 1.4) * wobble;
  const start: Point = [
    from[0] - (dx / length) * overshoot * random() + jitter() * 0.4 * wobble,
    from[1] - (dy / length) * overshoot * random() + jitter() * 0.4 * wobble,
  ];
  const end: Point = [
    to[0] + (dx / length) * overshoot * random() + jitter() * 0.4 * wobble,
    to[1] + (dy / length) * overshoot * random() + jitter() * 0.4 * wobble,
  ];
  const bend1 = jitter() * sway;
  const bend2 = jitter() * sway;
  const c1: Point = [from[0] + dx * 0.33 + nx * bend1, from[1] + dy * 0.33 + ny * bend1];
  const c2: Point = [from[0] + dx * 0.67 + nx * bend2, from[1] + dy * 0.67 + ny * bend2];
  return `M${round(start[0])} ${round(start[1])}C${round(c1[0])} ${round(c1[1])} ${round(c2[0])} ${round(c2[1])} ${round(end[0])} ${round(end[1])}`;
}

/** A straight line as drawn with a ruler and a second, lighter pass. */
export function line(from: Point, to: Point, seed: string | number, wobble = 1): string {
  const random = seeded(seed);
  return stroke(from, to, random, wobble) + stroke(from, to, random, wobble * 0.6);
}

/** A closed outline through the given corners, each side its own stroke. */
export function outline(points: readonly Point[], seed: string | number, wobble = 1): string {
  const random = seeded(seed);
  let path = '';
  for (let index = 0; index < points.length; index++) {
    path += stroke(points[index]!, points[(index + 1) % points.length]!, random, wobble);
  }
  return path;
}

/** An open run of strokes through the given points. */
export function polyline(points: readonly Point[], seed: string | number, wobble = 1): string {
  const random = seeded(seed);
  let path = '';
  for (let index = 0; index + 1 < points.length; index++) {
    path += stroke(points[index]!, points[index + 1]!, random, wobble);
  }
  return path;
}

/** A rectangle given by its corner and size. */
export function box(x: number, y: number, width: number, height: number, seed: string | number, wobble = 1): string {
  return outline([[x, y], [x + width, y], [x + width, y + height], [x, y + height]], seed, wobble);
}

/**
 * A loop drawn round something to mark it: slightly egg-shaped, and the pen
 * runs on past where it began.
 */
export function loop(cx: number, cy: number, rx: number, ry: number, seed: string | number): string {
  const random = seeded(seed);
  const steps = 9;
  const turn = (Math.PI * 2) / (steps - 1);
  const tilt = (random() - 0.5) * 0.5;
  const startAngle = Math.PI * (1.05 + random() * 0.25);
  const points: Point[] = [];
  for (let index = 0; index < steps + 1; index++) {
    const angle = startAngle + turn * index;
    const grow = 1 + (random() - 0.5) * 0.09 + index * 0.012;
    const x = Math.cos(angle) * rx * grow;
    const y = Math.sin(angle) * ry * grow;
    points.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]);
  }
  return smooth(points);
}

/** A thread hanging between two pins. `slack` is how far it sags, in the same units. */
export function thread(from: Point, to: Point, slack: number): string {
  const midX = (from[0] + to[0]) / 2;
  const midY = (from[1] + to[1]) / 2 + slack;
  return `M${round(from[0])} ${round(from[1])}Q${round(midX)} ${round(midY)} ${round(to[0])} ${round(to[1])}`;
}

/** Catmull-Rom spline through the points, as cubic Béziers. */
export function smooth(points: readonly Point[]): string {
  if (points.length < 2) return '';
  let path = `M${round(points[0]![0])} ${round(points[0]![1])}`;
  for (let index = 0; index + 1 < points.length; index++) {
    const p0 = points[Math.max(index - 1, 0)]!;
    const p1 = points[index]!;
    const p2 = points[index + 1]!;
    const p3 = points[Math.min(index + 2, points.length - 1)]!;
    const c1: Point = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Point = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    path += `C${round(c1[0])} ${round(c1[1])} ${round(c2[0])} ${round(c2[1])} ${round(p2[0])} ${round(p2[1])}`;
  }
  return path;
}

/** Parallel hatching inside a rectangle, for shaded or restricted areas. */
export function hatch(x: number, y: number, width: number, height: number, gap: number, seed: string | number): string {
  const random = seeded(seed);
  let path = '';
  for (let offset = -height; offset < width; offset += gap) {
    const x1 = Math.max(x, x + offset);
    const y1 = y + Math.max(0, -offset);
    const x2 = Math.min(x + width, x + offset + height);
    const y2 = y + Math.min(height, width - offset);
    if (x2 > x1) path += stroke([x1, y1], [x2, y2], random, 0.5);
  }
  return path;
}
