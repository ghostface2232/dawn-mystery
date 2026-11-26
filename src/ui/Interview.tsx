import { useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { u, names } from '../content/ui';
import type { PoseState } from '../contracts/sim';
import { notebookEntries } from './host';
import { Portrait } from './Portrait';
import { Line } from './Line';
import { Select, useUi } from './context';

export function Interview() {
  const { host, run, open, busy } = useUi(),
    s = host.snapshot.value,
    received = useSignal(''),
    q = useSignal(''),
    item = useSignal(''),
    held = useSignal(''),
    speech = useSignal<{ id: string; pose: PoseState } | null>(null);
  useEffect(
    () =>
      host.subscribe((e) => {
        if (e.type === 'speech') {
          if (host.streaming?.value) received.value = e.id;
          speech.value = e;
        }
      }),
    [host],
  );
  const latest = s.history.findLast(row => row.speaker === s.interview);
  return (
    <>
      {s.interview && <Portrait who={s.interview} pose={speech.value?.pose}/>}
      <h2>{s.interview && names[s.interview]}</h2>
      <p class="meta">
        {u.paused} · {u.clip}
      </p>
      <div class="transcript">
        {host.streaming?.value ? <p class="line">{host.streaming.value}</p> : latest ? (
            <Line
              key={latest.id}
              row={latest}
              newReply={speech.value?.id === latest.id && received.value !== latest.id}
              pose={speech.value?.id === latest.id ? speech.value.pose : undefined}
            />
        ) : (
          <p>{u.historyEmpty}</p>
        )}
      </div>
      {held.value && <button class="held-print" onClick={() => held.value = ''}>{host.notes.value.photos?.[held.value] && <img src={host.notes.value.photos[held.value]} alt=""/>}{notebookEntries(s.notebook.entries, host.notes.value).find(e => e.id === held.value)?.text}</button>}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!busy.value && q.value.trim()) {
            const result = await run({ type: 'ask', text: q.value.trim() });
            if (result.some((e) => e.type === 'speech')) q.value = '';
          }
        }}
      >
        <label>
          {u.question}
          <input
            placeholder={u.askHint}
            value={q.value}
            onInput={(e) => (q.value = e.currentTarget.value)}
          />
        </label>
        <button disabled={!q.value.trim() || busy.value}>
          {busy.value ? u.pending : u.ask}　{u.cost(2)}
        </button>
      </form>
      <div class="actions">
        <Select
          label={u.present}
          value={item.value}
          items={notebookEntries(s.notebook.entries, host.notes.value).map((x) => ({
            id: x.id,
            label: x.text,
          }))}
          set={(v) => (item.value = v)}
        />
        <button disabled={!item.value} onClick={() => { held.value = item.value; void run({ type: 'present', id: item.value }); }}>
          {u.present}
        </button>
        {s.interview === 'moon' && (
          <button onClick={() => run({ type: 'promise' })}>{u.promise}</button>
        )}
        <details class="side-notes">
          <summary>{u.interview}</summary>
          <section>
            <h3>{u.interview}</h3>
            {s.history.map(row => <Line key={row.id} row={row} newReply={false}/>)}
            <button onClick={event => open('notebook', event.currentTarget)}>{u.notebook}</button>
          </section>
        </details>
        <button onClick={event => open('camera', event.currentTarget)}>{u.camera}</button>
      </div>
    </>
  );
}
