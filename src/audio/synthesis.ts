import { signatures, type Voice } from './design';

export const rate = 24000;
const tau = 2 * Math.PI;
export type Dice = () => number;

export function buffer(context: BaseAudioContext, seconds: number, sample: (time: number) => number) {
  const result = context.createBuffer(1, Math.ceil(seconds * rate), rate);
  const channel = result.getChannelData(0);
  for (let i = 0; i < channel.length; i++) channel[i] = sample(i / rate);
  return result;
}

export function murmur(context: BaseAudioContext, voice: Voice, dice: Dice) {
  const profile = signatures[voice];
  let phase = 0;
  let end = 0;
  let start = 0;
  let length = 0;
  let phrase = 0;
  let pitch = 0;
  let aspiration = 0;
  let coefficients = [0, 0, 0];
  const previous = [0, 0, 0];
  const older = [0, 0, 0];
  const radii = [0.985, 0.977, 0.963];
  return buffer(context, 8.7, time => {
    if (time >= end) {
      start = time;
      length = (0.68 + dice() * 0.64) / profile.pace;
      pitch = profile.pitch * (0.93 + dice() * 0.14);
      phrase--;
      end = start + length + dice() * 0.035;
      if (phrase <= 0) {
        phrase = 2 + Math.floor(dice() * 5);
        end += 0.18 + dice() * 0.43;
      }
      const scale = 0.86 + profile.pitch / 900;
      coefficients = [340 + dice() * 310, 850 + dice() * 730, 2150 + dice() * 350]
        .map((frequency, index) => 2 * radii[index]! * Math.cos(tau * frequency * scale / rate));
    }
    const position = Math.min(1, (time - start) / length);
    const envelope = Math.sin(Math.PI * position) ** 0.85;
    phase += pitch / rate * (1 + profile.inflection * Math.sin(tau * position) + profile.grit * 0.09 * Math.sin(199 * time));
    phase %= 1;
    const noise = dice() - 0.5;
    aspiration += 0.38 * (noise - aspiration);
    const pulse = (phase < 0.19 ? Math.sin(Math.PI * phase / 0.19) : 0) - 0.121;
    const source = pulse * (1 + profile.grit * Math.sin(time * pitch * Math.PI)) + aspiration * (0.11 + profile.grit);
    let output = source * 0.17;
    for (let band = 0; band < 3; band++) {
      const sample = source * (1 - radii[band]!) + coefficients[band]! * previous[band]! - radii[band]! ** 2 * older[band]!;
      older[band] = previous[band]!;
      previous[band] = sample;
      output += sample / (2 + band);
    }
    return Math.tanh(output) * envelope * Math.min(1, time * 30, (8.7 - time) * 30);
  });
}

export type Texture = 'wash' | 'rain' | 'machinery' | 'hull' | 'wind' | 'breath';
export function texture(context: BaseAudioContext, kind: Texture, dice: Dice) {
  const seconds = 9 + dice() * 6;
  let brown = 0;
  let low = 0;
  let drop = 0;
  let phase = 0;
  let pitch = 1400;
  const sway = 0.7 + dice() * 0.4;
  return buffer(context, seconds, time => {
    const noise = dice() * 2 - 1;
    brown += 0.025 * (noise - brown);
    low += 0.012 * (brown - low);
    const swell = 0.55 + 0.45 * Math.sin(tau * time * sway / seconds - 1.5);
    const edge = Math.min(1, time * 5, (seconds - time) * 5);
    let sample: number;
    switch (kind) {
      case 'wind':
        // Pressure buffeting under the rail and air singing across its slots.
        phase += tau * (385 + 244 * swell + 22 * brown) / rate;
        sample = low * (1.3 + 2.7 * swell) + (brown - low) * swell
          + Math.sin(phase) * 0.075 * swell ** 5 + noise * 0.045 * swell;
        break;
      case 'breath': {
        const chest = Math.max(0, Math.sin(time * 1.32 + 0.5 * Math.sin(time * 0.81)));
        sample = (brown + 0.17 * (noise - brown)) * chest ** 2;
        break;
      }
      case 'wash':
        sample = (brown * 2.4 + low * 2.6) * (0.3 + swell);
        break;
      case 'rain':
        if (dice() < 0.0014) {
          drop = 0.1 + dice() * 0.65;
          pitch = 620 + dice() * 2100;
        }
        phase += tau * pitch / rate;
        drop *= 0.993;
        sample = (noise * 0.13 + brown * 0.45 + drop * Math.sin(phase)) * (0.6 + swell * 0.4);
        break;
      case 'hull':
        phase += tau * (124 + 46 * swell + 4 * Math.sin(39 * time)) / rate;
        sample = (Math.sin(phase) + 0.42 * Math.sin(phase * 2.71) + brown) * swell ** 18 * (0.6 + 0.4 * Math.sin(time * 31));
        break;
      case 'machinery':
        sample = brown + 0.09 * Math.sin(tau * 97 * time) + 0.07 * Math.sin(tau * 195.4 * time) + noise * 0.065;
        break;
    }
    return sample * edge;
  });
}
