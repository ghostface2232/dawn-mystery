import { describe, expect, it } from 'vitest';
import { acoustics, crossfade, random, transmission } from './design';
describe('ferry mix', () => {
  it('preserves power across the entire transition', () => {
    for (let i = 0; i <= 100; i++) {
      const { entering, leaving } = crossfade(i / 100);
      expect(entering ** 2 + leaving ** 2).toBeCloseTo(1, 10);
    }
  });
  it('masks and darkens a retreating or obscured speaker', () => {
    const open = transmission(1);
    const obscured = transmission(0.2, 4, 0.65);
    expect(obscured.gain).toBeLessThan(open.gain);
    expect(obscured.cutoff).toBeLessThan(open.cutoff);
    expect(obscured.masking).toBeGreaterThan(open.masking);
  });
  it('places shelter and crowd at the authored anchors', () => {
    expect(acoustics({ zone: 'landing', spot: 'pillar' }).sheltered).toBe(true);
    expect(acoustics({ zone: 'store', spot: 'store' }).crowd).toBeGreaterThan(0);
  });
  it('replays seeded choices', () => {
    const first = random(301);
    const second = random(301);
    for (let i = 0; i < 32; i++) expect(first()).toBe(second());
  });
});
