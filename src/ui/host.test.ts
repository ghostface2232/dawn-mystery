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
  it('marks the selected sentence inside the complete statement used as proof', () => {
    const text = 'A complete sentence. A second sentence.';
    const parts = sentences(text);
    expect(parts.join('')).toBe(text);
    const entry = { id: 'n7', t: 84, kind: 'statement' as const, text, statementId: 'a6' };
    const notes = emptyNotes();
    notes.clips.n7 = parts[1]!;
    expect(notebookEntries([entry], notes)).toEqual([{ ...entry, text: 'A complete sentence. 【A second sentence.】' }]);
    expect(entry.text).toBe(text);
  });
  it('marks the selected occurrence of a repeated sentence', () => {
    const text = 'Again. Again.';
    const entry = { id: 'n8', t: 84, kind: 'statement' as const, text };
    const notes = emptyNotes();
    notes.clips.n8 = 'Again.';
    notes.clipStarts = { n8: 7 };
    expect(notebookEntries([entry], notes)[0]?.text).toBe('Again. 【Again.】');
  });
  it('isolates annotations for each voyage', () => {
    const notes = emptyNotes();
    notes.draft.victim = 'baek';
    expect(emptyNotes().draft).toEqual({});
  });
});
