import type { SpotId, ZoneId } from '../../contracts/sim';
import type { AudioHost } from '../../audio/host';

export function walk(host: AudioHost, start: number) {
  const move = (seconds: number, zone: ZoneId, spot: SpotId = zone) => host.setListener({ zone, spot }, start + seconds);
  move(0, 'corridor');
  host.setNight(80, 0.08, start);
  host.footsteps('carpet', 'purser', 6, start + 3);
  host.play('door-push', {}, start + 8);
  move(9, 'lounge');
  move(20, 'corridor', '301-gap');
  host.setEavesdrop('gap', 0.75, start + 22);
  host.startMurmur('jung', 'gap', start + 23);
  host.setEavesdrop('gap', 0.15, start + 29);
  host.stopMurmur('jung', start + 33);
  host.startMurmur('seo', 'gap', start + 34);
  host.setEavesdrop('gap', 0.91, start + 37);
  host.noticed('gap', start + 42);
  host.play('missed-latch', {}, start + 42.2);
  host.play('lock-tick', {}, start + 44);
  move(48, 'stern');
  host.setNight(210, 0.56, start + 48);
  move(62, 'stairs');
  host.footsteps('steel', 'approaching', 7, start + 63);
  move(71, 'office');
  host.play('crt-power', {}, start + 72);
  host.broadcast(start + 79);
  host.play('page', 'ui', start + 95);
  host.play('pen', 'ui', start + 96);
  move(101, 'crew-hall', 'door');
  host.setNight(300, 0.84, start + 111);
  host.play('hydraulic-buzzer', {}, start + 111);
  host.play('watertight-door', {}, start + 114);
  move(115, 'vehicle');
}
