import { useSignal } from '@preact/signals';
import { useRef, useEffect, useLayoutEffect } from 'preact/hooks';
import { u, cameras } from '../content/ui';
import type { Camera, FootageEvent } from '../contracts/sim';
import { useUi, Select } from './context';
import { clock } from './host';
function Frame({
  channel,
  time,
  footage,
}: {
  channel: Camera | 'original' | 'device';
  time: number;
  footage?: FootageEvent;
}) {
  const { host } = useUi(),
    ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (ref.current) return host.mountFrame(ref.current, channel, time, footage);
  }, [host, channel, time, footage]);
  return (
    <div
      ref={ref}
      role="img"
      aria-label={channel === 'device' ? u.camera : channel === 'original' ? u.footage : u.cctv}
    />
  );
}
export function Viewfinder() {
  const { host, screen, open, run, notice } = useUi(),
    s = host.snapshot.value,
    selected = useSignal(''),
    seconds = useSignal(36 * 60),
    playing = useSignal(false);
  useEffect(() => {
    if (!playing.value) return;
    const timer = setInterval(() => {
      seconds.value++;
      if (seconds.value >= 36 * 60 + 8) playing.value = false;
    }, 1000);
    return () => clearInterval(timer);
  }, [playing.value]);
  const choices = [
    ...new Map(
      [
        ...s.possessions,
        ...s.exhibits,
        ...host.interactables.filter(
          (x) =>
            ['stain', 'watch', 'table', 'cap'].includes(x.id) &&
            x.zone === s.purser.zone &&
            x.spot === s.purser.spot,
        ),
      ].map((x) => [x.id, x]),
    ).values(),
  ];
  const original = screen.value === 'footage',
    id = original
      ? 'original'
      : selected.value || s.exhibits.at(-1)?.id || choices.at(-1)?.id || '';
  return (
    <>
      <div class="finder">
        <Frame
          channel={original ? 'original' : 'device'}
          time={original ? seconds.value / 60 : s.now}
        />
        <b>
          {original ? '4K' : '◎'}　{clock(original ? seconds.value / 60 : s.now)}:
          {original ? String(seconds.value % 60).padStart(2, '0') : '00'}
        </b>
        <span class="cross">＋</span>
      </div>
      <div class="actions">
        {original && (
          <button
            onClick={() => {
              if (seconds.value >= 36 * 60 + 8) seconds.value = 36 * 60;
              playing.value = !playing.value;
            }}
          >
            {playing.value ? u.stop : seconds.value >= 36 * 60 + 8 ? u.replay : u.play}
          </button>
        )}
        {!original && (
          <Select label={u.target} items={choices} value={id} set={(v) => (selected.value = v)} />
        )}
        <button
          disabled={!id}
          onClick={async () => {
            const count = s.notebook.entries.length;
            await run({ type: 'photo', id });
            if (host.snapshot.value.notebook.entries.length > count) notice.value = u.captured;
          }}
        >
          {u.photo}
        </button>
        {!original && choices.some((x) => x.id === 'original') && (
          <button onClick={() => open('footage')}>{u.footage}</button>
        )}
      </div>
      {!choices.length && <p>{u.emptyCamera}</p>}
    </>
  );
}
export function Cctv() {
  const { host, run } = useUi(),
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
        <textarea rows={4} value={msg.value} onInput={(e) => (msg.value = e.currentTarget.value)} />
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
          msg.value = '';
          timer.current = setTimeout(() => (air.value = false), 2400);
        }}
      >
        {u.transmit}　{u.cost(5)}
      </button>
    </>
  );
}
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
      <div class="timeboard">
        {clock(now)}　→　{clock(target.value)}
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
