import { buffer, rate, type Dice } from './synthesis';

type Material = 'contact' | 'rub' | 'motor' | 'bell' | 'air';
interface Layer {
  material: Material;
  start: number;
  length: number;
  pitch: number;
  level: number;
  sweep: number;
}
const layer = (material: Material, start: number, length: number, pitch: number, level: number, sweep = 0): Layer =>
  ({ material, start, length, pitch, level, sweep });
const hit = (at: number, pitch: number, level = 0.5, length = 0.12) => layer('contact', at, length, pitch, level, -0.27);
const rub = (at: number, length: number, pitch: number, level = 0.36) => layer('rub', at, length, pitch, level, 0.35);
const motor = (at: number, length: number, pitch: number, level = 0.36) => layer('motor', at, length, pitch, level, -0.06);
const bell = (at: number, length: number, pitch: number, level = 0.4) => layer('bell', at, length, pitch, level);
const hiss = (at: number, length: number, pitch: number, level = 0.4) => layer('air', at, length, pitch, level);

export const effects = {
  'step-carpet': [hit(0, 84, 0.55), rub(0.047, 0.18, 530, 0.27)],
  'step-steel': [hit(0, 119, 0.57), bell(0.018, 0.32, 423, 0.13), hit(0.098, 220, 0.23)],
  'door-push': [hit(0, 96), rub(0.06, 0.58, 330), hit(0.59, 72, 0.32)],
  'stiff-closer': [rub(0, 1.28, 525), motor(0.12, 0.96, 83, 0.11)],
  'missed-latch': [hit(0, 1040), hit(0.072, 720, 0.36), hit(0.19, 205, 0.16)],
  'lock-tick': [hit(0, 1840, 0.34, 0.044), bell(0.018, 0.06, 2110, 0.12)],
  locker: [hit(0, 610), rub(0.08, 0.34, 730), hit(0.45, 135), bell(0.45, 0.38, 291, 0.18)],
  reader: [bell(0, 0.14, 1580), bell(0.12, 0.16, 2110, 0.26)],
  'crt-power': [hit(0, 66, 0.85, 0.38), hiss(0.08, 0.65, 4800, 0.3)],
  'crt-whine': [bell(0, 2.6, 9720, 0.052), motor(0.04, 2.6, 60, 0.09)],
  'crt-scrub': Array.from({ length: 13 }, (_, i) => rub(i * 0.041, 0.034, 820 + i * 91)),
  'crt-static': [hiss(0, 1.2, 7700, 0.45)],
  microphone: [hit(0, 134, 0.7), rub(0.06, 0.23, 470), hit(0.29, 1170, 0.22)],
  'pa-chime': [bell(0, 0.78, 659), bell(0.43, 1.12, 494)],
  phone: [motor(0, 0.37, 153), motor(0.56, 0.45, 151), hit(0.05, 145, 0.17)],
  shutter: [hit(0, 1200), rub(0.024, 0.058, 2250), hit(0.095, 632)],
  page: [rub(0, 0.28, 1800), hiss(0.12, 0.33, 4500), hit(0.43, 620, 0.17)],
  pen: [rub(0, 0.19, 2290), rub(0.24, 0.31, 1680), rub(0.62, 0.11, 2700)],
  stamp: [hit(0, 147, 0.86), hit(0.026, 430, 0.33), rub(0.21, 0.07, 980)],
  pin: [rub(0, 0.13, 1420), hit(0.12, 880, 0.48)],
  thread: [rub(0, 0.48, 1590), bell(0.47, 0.24, 414, 0.13)],
  'hydraulic-buzzer': [motor(0, 0.94, 281, 0.58), motor(1.2, 0.94, 281, 0.58)],
  'watertight-door': [hit(0, 63, 0.84, 0.42), motor(0.24, 4.1, 68, 0.55), rub(0.51, 3.62, 342, 0.53), hit(4.4, 54, 0.85, 0.6)],
  flashlight: [hit(0, 1340, 0.4, 0.047), hit(0.037, 690, 0.3, 0.07)],
};
export type Effect = keyof typeof effects;

export const scores = {
  contradiction: [293.66, 311.13], confession: [392, 293.66, 246.94], caught: [146.83, 220, 293.66],
  perfect: [293.66, 349.23, 440, 523.25, 392, 293.66],
  insufficient: [293.66, 349.23, 329.63, 246.94],
  misidentification: [311.13, 293.66, 233.08, 207.65, 138.59],
  timeout: [220, 196, 164.81, 146.83],
};
export type Cue = keyof typeof scores;
export type Sound = Effect | Cue;
export function isCue(sound: Sound): sound is Cue { return Object.hasOwn(scores, sound); }

// The final cadence stays open for insufficient evidence. For a false arrest
// the voices converge by a semitone, while timeout leaves increasingly long gaps.
const phrasing: Record<Cue, { attacks: number[]; sustain: number; octave: number }> = {
  contradiction: { attacks: [0, 0.19], sustain: 1.7, octave: 0.24 },
  confession: { attacks: [0, 0.93, 2.36], sustain: 3.4, octave: 0.18 },
  caught: { attacks: [0, 0.27, 0.94], sustain: 2.3, octave: 0.39 },
  perfect: { attacks: [0, 0.71, 1.48, 3.01, 4.11, 5.6], sustain: 3.6, octave: 0.22 },
  insufficient: { attacks: [0, 0.89, 2.43, 4.77], sustain: 2.7, octave: 0.12 },
  misidentification: { attacks: [0, 0.12, 1.84, 2.06, 4.16], sustain: 3.2, octave: 0.36 },
  timeout: { attacks: [0, 1.17, 3.26, 6.44], sustain: 2, octave: 0.29 },
};

export function strike(context: BaseAudioContext, sound: Sound, dice: Dice) {
  const cue = isCue(sound);
  const parts = cue
    ? scores[sound].flatMap((pitch, i) => {
      const { attacks, sustain, octave } = phrasing[sound];
      return [
        bell(attacks[i]!, sustain, pitch, 0.46),
        bell(attacks[i]! + 0.07, sustain + 0.4, pitch / 2, octave),
      ];
    })
    : effects[sound];
  const seconds = Math.max(...parts.map(part => part.start + part.length));
  const output = buffer(context, seconds + 0.02, () => 0);
  const samples = output.getChannelData(0);
  for (const part of parts) {
    const pitch = part.pitch * (cue ? 1 : 0.973 + dice() * 0.054);
    let phase = 0;
    let soft = 0;
    let previous = 0;
    const offset = Math.round(part.start * rate);
    for (let i = 0; i < part.length * rate; i++) {
      const t = i / rate;
      const progress = t / part.length;
      phase += 2 * Math.PI * pitch * (1 + part.sweep * progress) / rate;
      const noise = dice() * 2 - 1;
      soft += Math.min(0.88, pitch / 5400) * (noise - soft);
      const grain = soft - previous;
      previous += 0.065 * grain;
      let sample: number;
      let decay = 1;
      switch (part.material) {
        case 'contact':
          sample = Math.sin(phase) * 0.64 + Math.sin(phase * 2.68) * 0.19 + grain * 1.5;
          decay = Math.exp(-6 * progress);
          break;
        case 'bell':
          sample = Math.sin(phase) + 0.13 * Math.sin(phase * 2.002) * Math.exp(-4 * progress);
          decay = Math.exp(-3.6 * progress);
          break;
        case 'motor':
          sample = (Math.sin(phase) + Math.sin(phase * 3) * 0.38 + grain) * (0.75 + 0.25 * Math.sin(phase * 0.081));
          break;
        case 'rub':
          sample = (grain * 3 + Math.sin(phase) * 0.15) * Math.sin(Math.PI * progress) * (0.68 + 0.32 * Math.sin(phase * 0.032));
          break;
        case 'air':
          sample = grain * Math.sin(Math.PI * progress);
          break;
      }
      const edge = Math.min(1, t / (cue ? 0.09 : 0.005), (part.length - t) / 0.014);
      samples[offset + i] = samples[offset + i]! + sample * decay * edge * part.level;
    }
  }
  return output;
}
