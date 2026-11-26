import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { ZoneId } from '../contracts/sim';
import { ScriptedBrain } from '../llm/scripted';
import { createSimulation } from '../sim';
import { figures, sceneAt, zones } from './scenery';
import evidence from '../content/scenes/evidence.json';

it('maps every simulation location, exit and inspectable to shipped art', () => {
  const sim = createSimulation(7, new ScriptedBrain());
  expect(Object.keys(zones).sort()).toEqual(sim.ship.map(zone => zone.id).sort());
  for (const zone of sim.ship) {
    expect(zones[zone.id].exits.slice().sort()).toEqual(Object.keys(zone.exits).sort());
    for (const spot of zone.spots) {
      const { plate, view } = sceneAt({ zone: zone.id, spot: spot.id });
      expect(existsSync('public' + plate), plate).toBe(true);
      expect(view.concealedFrom).toEqual(spot.concealedFrom);
    }
  }
  for (const item of sim.interactables) {
    const point = sceneAt(item).view.objects[item.id];
    expect(point, item.id).toHaveLength(2);
    for (const coordinate of point!) expect(coordinate).toBeGreaterThanOrEqual(0);
  }
  for (const { plate } of [...Object.values(figures), ...evidence]) {
    expect(existsSync('public' + plate), plate).toBe(true);
  }
  const visited = new Set<ZoneId>();
  function walk(zone: ZoneId) {
    if (visited.has(zone)) return;
    visited.add(zone);
    zones[zone].exits.forEach(walk);
  }
  walk('301');
  expect(visited.size).toBe(sim.ship.length);
});
