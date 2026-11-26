import type { Effect } from './foley';
const takes = (name: string, count: number) =>
  Array.from({ length: count }, (_, i) => 'foley/' + name + '-' + i + '.ogg');
export const recordedEffects: Partial<Record<Effect, string[]>> = {
  'step-carpet': takes('carpet', 4),
  'step-steel': takes('steel', 4),
  page: takes('page', 3),
  'door-push': ['foley/push.ogg'],
  'stiff-closer': ['foley/closer.ogg'],
  'missed-latch': ['foley/latch.ogg'],
  locker: ['foley/locker.ogg'],
  stamp: ['foley/stamp.ogg'],
  shutter: ['foley/shutter.ogg'],
};
