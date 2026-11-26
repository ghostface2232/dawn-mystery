import { expect, it, vi } from 'vitest';
import { AudioHost } from '../audio/host';

it('keeps the available takes when one recording fails', async () => {
  const recordings = new Map();
  vi.stubGlobal('fetch', async (url: string) => ({
    ok: !url.endsWith('carpet-0.ogg'), arrayBuffer: async () => new ArrayBuffer(1)
  }));
  try {
    await AudioHost.prototype.loadRecordings.call({
      recordings, context: { decodeAudioData: async () => ({}) }
    } as unknown as AudioHost);
    expect(recordings.get('step-carpet')).toHaveLength(3);
  } finally {
    vi.unstubAllGlobals();
  }
});
