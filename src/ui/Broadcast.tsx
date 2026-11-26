import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { u } from '../content/ui';
import { useUi } from './context';

export function Broadcast() {
  const { run, host } = useUi(),
    msg = useSignal(''),
    air = useSignal(false),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <>
      <div class={'mic ' + (air.value ? 'live' : '')}>
        <b>●　{u.onAir}</b>
        <div class="meter" />
      </div>
      <label>
        {u.mic}
        <textarea readOnly={air.value} rows={4} value={msg.value} onInput={(e) => (msg.value = e.currentTarget.value)} />
      </label>
      <button
        disabled={!msg.value.trim() || air.value}
        onClick={async () => {
          air.value = true;
          const before = host.snapshot.value.now;
          await run({ type: 'broadcast', text: msg.value.trim() });
          if (host.snapshot.value.now === before) {
            air.value = false;
            return;
          }

          timer.current = setTimeout(() => { air.value = false; msg.value = ''; }, 2400);
        }}
      >
        {u.transmit}　{u.cost(5)}
      </button>
    </>
  );
}
