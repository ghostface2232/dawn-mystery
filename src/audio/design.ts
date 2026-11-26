import type { CharacterId, Place, ZoneId } from '../contracts/sim';

export const buses = ['ambience', 'voices', 'foley', 'music', 'ui'] as const;
export type Bus = typeof buses[number];
export const unit = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;

export function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function transmission(clarity: number, distance = 0, occlusion = 0) {
  const openness = unit(clarity) * (1 - 0.85 * unit(occlusion));
  return {
    cutoff: 220 * 38 ** openness / (1 + Math.max(0, distance) * 0.03),
    gain: (0.18 + 0.82 * openness) / (1 + Math.max(0, distance) * 0.24),
    masking: 1 + (1 - openness) * 0.48,
  };
}

export function crossfade(progress: number) {
  const angle = unit(progress) * Math.PI / 2;
  return { entering: Math.sin(angle), leaving: Math.cos(angle) };
}

export const compartments = {
  '301': 'cabin', '302': 'cabin', '303': 'cabin', '304': 'cabin',
  corridor: 'carpet', lounge: 'glass', port: 'outside', starboard: 'outside',
  stern: 'stern', stairs: 'stairs', landing: 'landing', store: 'store',
  karaoke: 'booth', dorm: 'dorm', 'passage-port': 'outside', 'passage-starboard': 'outside',
  'crew-cabins': 'cabin', 'crew-lounge': 'cabin', 'crew-hall': 'landing',
  'back-stair': 'landing', office: 'office', server: 'server', vehicle: 'hold',
} as const satisfies Record<ZoneId, string>;

export function acoustics(place: Place) {
  const room = compartments[place.zone];
  const exposed = ['outside', 'stern', 'stairs'].includes(room);
  const rain = exposed ? 1 : room === 'glass' ? 0.78 : room === 'cabin' ? 0.27 : 0.09;
  const ventilation = { server: 1, store: 0.54, dorm: 0.27, carpet: 0.12, office: 0.37,
    cabin: 0.10, glass: 0.16, stairs: 0.07, landing: 0.32, hold: 0.48,
    outside: 0.03, stern: 0.02, booth: 0.21 };
  const fan = ventilation[room];
  const engine = room === 'hold' ? 0.062 : room === 'stern' ? 0.052 : room === 'dorm' ? 0.029 : 0.038;
  const crowd = room === 'glass' ? 0.55 : room === 'store' ? 0.38 : 0;
  const echo = room === 'hold' ? 0.29 : ['stairs', 'landing', 'glass'].includes(room) ? 0.16 : exposed ? 0.02 : 0.065;
  const sheltered = ['booth','pillar','dorm-curtain','301-gap','rail-hide'].includes(place.spot);
  return { room, exposed, rain, fan, crowd, echo, sheltered, engine };
}

export const signatures = {
  jung: { pitch: 89, pace: 2.5, grit: 0.38, inflection: 0.075 },
  seo: { pitch: 192, pace: 4.8, grit: 0.04, inflection: 0.045 },
  moon: { pitch: 227, pace: 4.2, grit: 0.07, inflection: 0.19 },
  kang: { pitch: 102, pace: 1.85, grit: 0.17, inflection: 0.038 },
  lee: { pitch: 152, pace: 5.1, grit: 0.22, inflection: 0.14 },
  yoon: { pitch: 173, pace: 2.85, grit: 0.09, inflection: 0.105 },
  purser: { pitch: 134, pace: 3.35, grit: 0.08, inflection: 0.06 },
} satisfies Record<CharacterId | 'purser', object>;
export type Voice = keyof typeof signatures;

