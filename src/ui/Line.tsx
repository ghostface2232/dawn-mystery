import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { names, poses } from '../content/ui';
import type { PoseState, Statement } from '../contracts/sim';
import { clock, sentences } from './host';
import { useUi } from './context';

export function Line({ row, newReply, pose }: { row: Statement; newReply: boolean; pose?: PoseState }) {
  const { host, run } = useUi(),
    length = useSignal(newReply ? 0 : row.text.length),
    el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!newReply || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      length.value = row.text.length;
      return;
    }
    length.value = 0;
    let timer: ReturnType<typeof setTimeout>;
    const cadence = { jung: 62, seo: 36, moon: 29, lee: 31, yoon: 41, kang: 47, baek: 40, purser: 40 };
    function reveal() {
      length.value = Math.min(row.text.length, length.value + 2);
      if (length.value < row.text.length) {
        const pause = /[.,!?…]/.test(row.text.slice(length.value - 2, length.value));
        timer = setTimeout(reveal, pause ? 145 : cadence[row.speaker]);
      }
    }
    reveal();
    return () => clearTimeout(timer);
  }, [row.id, newReply]);
  useEffect(() => {
    if (newReply) el.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  const parts = sentences(row.text);
  const marked = host.snapshot.value.notebook.entries.filter((e) => e.statementId === row.id);
  async function clip(sentence: string, start: number) {
    const events = await run({ type: 'underline', id: row.id });
    if (events.some((e) => e.type === 'notice')) return;
    const entry = host.snapshot.value.notebook.entries.at(-1);
    if (entry?.statementId === row.id) {
      const notes = host.notes.value;
      host.notes.value = {
        ...notes,
        clips: { ...notes.clips, [entry.id]: sentence.trim() },
        clipStarts: { ...notes.clipStarts, [entry.id]: start + sentence.indexOf(sentence.trim()) }
      };
    }
  }
  let offset = 0;
  return (
    <div class="line" ref={el}>
      <small>
        {clock(row.t)}　{names[row.speaker]} {pose && ' / ' + poses[pose]}
      </small>
      <div>
        {parts.map((sentence) => {
          const start = offset;
          offset += sentence.length;
          const display = sentence.slice(0, Math.max(0, length.value - start));
          const clipped = marked.some(
            (e) => (host.notes.value.clips[e.id] ?? e.text) === sentence.trim()
              && (host.notes.value.clipStarts?.[e.id] ?? row.text.indexOf(sentence.trim())) === start + sentence.indexOf(sentence.trim()),
          );
          return (
            display && (
              <button
                class={clipped ? 'quote underlined' : 'quote'}
                disabled={clipped || length.value < offset}
                onClick={() => clip(sentence, start)}
              >
                {display}
              </button>
            )
          );
        })}
        {!length.value && '…'}
      </div>
    </div>
  );
}
