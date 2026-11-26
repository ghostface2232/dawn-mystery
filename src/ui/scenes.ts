import type { ZoneId } from '../contracts/sim';

export function locationPlate(zone: ZoneId) {
  if (zone === 'office' || zone === 'server') return 'office';
  if (zone === 'vehicle') return 'vehicle';
  if (zone === 'lounge' || zone === 'crew-lounge') return 'lounge';
  if (['301', '302', '303', '304', 'dorm', 'crew-cabins'].includes(zone)) return 'cabin';
  return 'corridor';
}

