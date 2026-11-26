import type { ZoneId } from '../../contracts/sim';
import { ship } from '../../content/case/ship';
import { buses, signatures, type Voice } from '../../audio/design';
import { AudioHost } from '../../audio/host';
import { effects, scores, type Sound } from '../../audio/foley';
import { walk } from './walk';

interface Clip {
  seconds: number;
  schedule: (host: AudioHost) => void;
}
const catalogue: Record<string, Clip> = {};
function bed(zone: ZoneId, seconds: number): Clip {
  return { seconds, schedule(host) {
    host.setVolume('music', 0);
    host.setListener({ zone, spot: zone });
  } };
}
for (const room of ship) catalogue['bed-' + room.id] = bed(room.id, 20);
catalogue['variation-stern'] = bed('stern', 120);
for (const id of Object.keys(signatures) as Voice[]) {
  if (id === 'purser') continue;
  for (const clarity of [1, 0.5, 0.15]) {
    catalogue['voice-' + id + '-' + clarity] = { seconds: 5, schedule(host) {
      host.setVolume('music', 0);
      host.setEavesdrop('gap', clarity, 0.1);
      host.startMurmur(id, 'gap', 0.2);
      host.noticed('gap', 4.5);
    } };
  }
}
for (const cue of Object.keys(scores) as Sound[]) catalogue['cue-' + cue] = {
  seconds: 11, schedule(host) { host.play(cue, {}, 0.2); },
};
function sequence(seconds: number, sounds: Sound[], ui = false): Clip {
  return { seconds, schedule(host) {
    host.setVolume('music', 0);
    sounds.forEach((name, i) => host.play(name, ui ? 'ui' : {}, 0.2 + i * (seconds - 2.5) / sounds.length));
  } };
}
catalogue['301-door'] = sequence(8, ['door-push', 'stiff-closer', 'missed-latch', 'lock-tick']);
catalogue.notebook = sequence(9, ['page', 'pen', 'stamp', 'pin', 'thread'], true);
catalogue.crt = sequence(8, ['crt-power', 'crt-whine', 'crt-scrub', 'crt-static']);
catalogue['hydraulic-door'] = { seconds: 9, schedule(host) {
  host.setVolume('music', 0);
  host.play('hydraulic-buzzer', {}, 0.2);
  host.play('watertight-door', {}, 2.7);
} };
catalogue['pa-broadcast'] = { seconds: 12, schedule(host) { host.broadcast(0.2); } };
catalogue['other-foley'] = sequence(12, ['locker', 'phone', 'shutter', 'reader', 'flashlight', 'step-carpet', 'step-steel']);
catalogue['two-minute-walk'] = { seconds: 120, schedule(host) { walk(host, 0); } };
catalogue['bus-music'] = { seconds: 12, schedule(host) { host.setNight(290, 0.9); } };
catalogue['boundary-check'] = { seconds: 2, schedule(host) {
  host.setVolume('music', 0);
  host.startMurmur('seo', 'gap', 0.2);
  host.startMurmur('seo', 'gap', 0.8);
  host.noticed('gap', 1.6);
} };
catalogue['bulkhead-check'] = { seconds: 5, schedule(host) {
  host.setVolume('music', 0);
  host.setListener({ zone: 'dorm', spot: 'dorm' }, 0.1);
  host.setListener({ zone: 'corridor', spot: '301-gap' }, 1.7);
  host.setListener({ zone: '301', spot: '301' }, 1.96);
} };
catalogue['headroom-check'] = { seconds: 8, schedule(host) {
  host.setListener({ zone: 'stern', spot: 'stern' });
  host.broadcast(0.1);
  for (const effect of Object.keys(effects) as Sound[]) host.play(effect, {}, 0.3);
} };
export const clips = Object.keys(catalogue);

function wav(data: AudioBuffer) {
  const channels = data.numberOfChannels;
  const size = data.length * channels * 2;
  const bytes = new Uint8Array(size + 44);
  const header = new DataView(bytes.buffer);
  const label = (offset: number, value: string) => bytes.set(new TextEncoder().encode(value), offset);
  label(0, 'RIFF');
  header.setUint32(4, size + 36, true);
  label(8, 'WAVEfmt ');
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, channels, true);
  header.setUint32(24, data.sampleRate, true);
  header.setUint32(28, data.sampleRate * channels * 2, true);
  header.setUint16(32, channels * 2, true);
  header.setUint16(34, 16, true);
  label(36, 'data');
  header.setUint32(40, size, true);
  const samples = new Int16Array(bytes.buffer, 44);
  let peak = 0;
  for (let channel = 0; channel < channels; channel++) {
    const source = data.getChannelData(channel);
    for (let i = 0; i < source.length; i++) {
      const sample = source[i]!;
      peak = Math.max(peak, Math.abs(sample));
      samples[i * channels + channel] = Math.round(Math.max(-1, Math.min(1, sample)) * 32767);
    }
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return { base64: btoa(binary), peak };
}

export async function renderClip(name: string) {
  const clip = catalogue[name]!;
  const context = new OfflineAudioContext(2, clip.seconds * 24000, 24000);
  const host = new AudioHost(context, 301);
  await host.loadRecordings();
  clip.schedule(host);
  // Close the listening window with a short fade, preserving natural tails within it.
  for (const bus of buses) host.setVolume(bus, 0, clip.seconds - 0.08);
  return wav(await context.startRendering());
}
