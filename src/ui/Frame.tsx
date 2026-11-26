import { useRef, useLayoutEffect } from 'preact/hooks';
import type { Camera, FootageEvent } from '../contracts/sim';
import { u } from '../content/ui';
import { useUi } from './context';

export function Frame({
  channel,
  time,
  footage,
  target,
}: {
  channel: Camera | 'original' | 'device';
  time: number;
  footage?: FootageEvent;
  target?: string;
}) {
  const { host } = useUi(),
    ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (ref.current) return host.mountFrame(ref.current, channel, time, footage, target);
  }, [host, channel, time, footage, target]);
  return (
    <div
      ref={ref}
      role="img"
      aria-label={channel === 'device' ? u.camera : channel === 'original' ? u.footage : u.cctv}
    />
  );
}
