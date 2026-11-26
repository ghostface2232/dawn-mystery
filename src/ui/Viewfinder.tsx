import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { u } from '../content/ui';
import { Select, useUi } from './context';
import { clock } from './host';
import { Frame } from './Frame';

export function Viewfinder({ initialTarget }: { initialTarget?: string }) {
  const { host, screen, open, run, notice } = useUi(),
    s = host.snapshot.value,
    selected = useSignal(initialTarget ?? ''),
    prints = useSignal(0),
    finder = useRef<HTMLDivElement>(null),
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
  const focus = host.focus.value;
  const aimed = focus?.kind === 'object' && choices.some(choice => choice.id === focus.id) ? focus.id : '';
  const original = screen.value === 'footage',
    id = original
      ? 'original'
      : selected.value || aimed || s.exhibits.at(-1)?.id || choices.at(-1)?.id || '';
  return (
    <>
      <div class="finder" ref={finder}>{prints.value > 0 && <i class="shutter" key={prints.value}/>}
        <Frame
          target={id}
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
        <button class="shutter-button" aria-label={u.photo}
          disabled={!id || (host.framedTarget && host.framedTarget.value !== id)}
          onClick={async () => {
            const frame = finder.current?.querySelector('canvas');
            const count = s.notebook.entries.length;
            await run({ type: 'photo', id });
            if (host.snapshot.value.notebook.entries.length > count) {
              prints.value++;
              notice.value = u.captured;
              const entry = host.snapshot.value.notebook.entries.at(-1);
              if (entry && frame) {
                const print = document.createElement('canvas');
                print.width = 240;
                print.height = 140;
                print.getContext('2d')?.drawImage(frame, 0, 0, 240, 140);
                try {
                  host.notes.value = { ...host.notes.value, photos: { ...host.notes.value.photos, [entry.id]: print.toDataURL('image/jpeg', .75) } };
                } catch {
                  // Some world renderers own a cross-origin frame. Its written record remains available.
                }
              }
            }
          }}
        >
          {u.photo}
        </button>
        {!original && choices.some((x) => x.id === 'original') && (
          <button onClick={event => open('footage', event.currentTarget)}>{u.footage}</button>
        )}
      </div>
      {prints.value > 0 && <div class="developing" key={prints.value}><img alt={u.captured} src={host.notes.value.photos?.[s.notebook.entries.at(-1)?.id ?? '']}/></div>}
      {!choices.length && <p>{u.emptyCamera}</p>}
    </>
  );
}
