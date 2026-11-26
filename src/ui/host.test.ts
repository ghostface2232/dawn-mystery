import { describe, expect, it } from 'vitest';
import { clock, pairKey, emptyNotes, sentences, notebookEntries } from './host';
describe('overlay clock and notebook', () => {
  it('wraps archive time across midnight and drops partial minutes', () => {
    expect([-70, -1, 0, 84.9, 360].map(clock)).toEqual([
      '22:50',
      '23:59',
      '00:00',
      '01:24',
      '06:00',
    ]);
  });
  it('preserves a pinned relationship independent of entry order', () => {
    expect(pairKey('x', 'y')).toBe(pairKey('y', 'x'));
    expect(pairKey('a:b', 'c')).not.toBe(pairKey('a', 'b:c'));
  });
  it('clips a single sentence while retaining the simulation evidence ID', () => {
    const text = 'A complete sentence. A second sentence.';
    const parts = sentences(text);
    expect(parts.join('')).toBe(text);
    const entry = { id: 'n7', t: 84, kind: 'statement' as const, text, statementId: 'a6' };
    const notes = emptyNotes();
    notes.clips.n7 = parts[1]!;
    expect(notebookEntries([entry], notes)).toEqual([{ ...entry, text: 'A second sentence.' }]);
    expect(entry.text).toBe(text);
  });
  it('isolates annotations for each voyage', () => {
    const notes = emptyNotes();
    notes.draft.victim = 'baek';
    expect(emptyNotes().draft).toEqual({});
  });
});
