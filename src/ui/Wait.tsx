import { useSignal } from '@preact/signals';
import { u } from '../content/ui';
import { useUi } from './context';
import { clock } from './host';

export function Wait() {
  const { host, run } = useUi(),
    now = Math.floor(host.snapshot.value.now),
    goals = Array.from({ length: Math.ceil((360 - now) / 30) }, (_, i) =>
      Math.min(360, now + (i + 1) * 30),
    ),
    target = useSignal(goals[0] ?? 360),
    waiting = useSignal(false);
  return (
    <>
      <i class="world-light" style={{ opacity: Math.max(0,(now - 80) / 400) }}/><div class="timeboard"><span class="dial" aria-hidden="true"><i style={{transform: 'rotate(' + now / 2 + 'deg)'}}/><i style={{transform: 'rotate(' + now * 6 + 'deg)'}}/></span>
        <output>{clock(now)}　→　{clock(target.value)}</output>
      </div>
      <p>{u.waitHint}</p>
      <label>
        {u.waitUntil}
        <select value={target.value} onChange={(e) => (target.value = +e.currentTarget.value)}>
          {goals.map((n) => (
            <option value={n}>{clock(n)}</option>
          ))}
        </select>
      </label>
      <button
        disabled={waiting.value}
        onClick={async () => {
          waiting.value = true;
          const end = goals.includes(target.value) ? target.value : (goals[0] ?? 360);
          while (host.snapshot.value.now < end && !host.snapshot.value.verdict) {
            const before = host.snapshot.value.now;
            const es = await run({ type: 'wait' });
            if (host.snapshot.value.now === before || es.some((e) => e.type === 'notice')) break;
          }
          target.value = Math.min(360, Math.floor(host.snapshot.value.now) + 30);
          waiting.value = false;
        }}
      >
        {u.wait}
      </button>
    </>
  );
}
