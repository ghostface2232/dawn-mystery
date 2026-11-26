import { useSignal } from '@preact/signals';
import { u, cameras } from '../content/ui';
import type { Camera, FootageEvent } from '../contracts/sim';
import { useUi } from './context';
import { clock } from './host';
import { Frame } from './Frame';

export function Cctv() {
  const { host, run } = useUi(),
    drag = useSignal<{ x: number; time: number } | null>(null),
    now = Math.floor(host.snapshot.value.now),
    time = useSignal(now),
    channel = useSignal<Camera>(1),
    result = useSignal<FootageEvent | undefined>();
  const shown =
    result.value?.camera === channel.value && result.value?.t === time.value
      ? result.value
      : undefined;
  return (
    <div class="terminal">
      <div class="quad">
        {cameras.map((name, i) => {
          const cam = (i + 1) as Camera;
          return (
            <button
              class="feed"
              aria-pressed={channel.value === cam}
              onClick={() => (channel.value = cam)}
            >
              <Frame
                channel={cam}
                time={time.value}
                footage={shown?.camera === cam ? shown : undefined}
              />
              <span>
                {String(cam).padStart(2, '0')}　{name}
              </span>
              <strong>{clock(time.value)}:00</strong>
            </button>
          );
        })}
      </div>
      <p class="monitor-note">{shown?.text ?? u.blank}</p>
      <label>
        {u.monitor}
        <input
          type="range"
          min="-70"
          max={now}
          value={time.value}
          onInput={(e) => (time.value = +e.currentTarget.value)}
        />
      </label>
      <input type="range" class="jog" aria-label={u.jog} min={-70} max={now} value={time.value}
        style={{ '--angle': time.value * 7 + 'deg' }}
        onInput={event => time.value = Number(event.currentTarget.value)}
        onPointerDown={event => {
          event.preventDefault();
          event.currentTarget.focus();
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.value = { x: event.clientX, time: time.value };
        }}
        onPointerMove={event => {
          if (drag.value) time.value = Math.max(-70, Math.min(now,
            drag.value.time + Math.round((event.clientX - drag.value.x) / 3)));
        }}
        onLostPointerCapture={() => drag.value = null}/>
      <div class="limits">
        <span>22:50</span>
        <span>{clock(now)}</span>
      </div>
      <div class="actions">
        {[-30, -1, 1, 30].map((n) => (
          <button onClick={() => (time.value = Math.max(-70, Math.min(now, time.value + n)))}>
            {n > 0 ? '+' : ''}
            {n}
            {u.minute}
          </button>
        ))}
        <button
          onClick={async () => {
            const es = await run({ type: 'cctv', camera: channel.value, t: time.value });
            result.value = es.find((x) => x.type === 'footage');
          }}
        >
          {u.capture}　{u.cost(10)}
        </button>
      </div>
    </div>
  );
}
