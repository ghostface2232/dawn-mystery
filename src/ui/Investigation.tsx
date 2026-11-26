import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { u, kinds, tags, names, poses } from '../content/ui';
import type { Entry, LinkTag, PoseState, Statement } from '../contracts/sim';
import { clock, pairKey, notebookEntries, sentences } from './host';
import { Select, useUi } from './context';

export function Person() {
  const { host, open, run } = useUi(),
    f = host.focus.value,
    s = host.snapshot.value;
  if (f?.kind !== 'person' || s.people[f.id].zone !== s.purser.zone) return <p>{u.noPeople}</p>;
  const who = f.id,
    talk = async () => {
      await run({ type: 'interview', who });
      if (host.snapshot.value.interview) open('interview');
    };
  return (
    <>
      <h2>{names[who]}</h2>
      <p>
        {s.people[who].outfit} · {s.people[who].activity}
      </p>
      <div class="actions">
        <button onClick={talk}>{u.talk}</button>
        <button onClick={() => run({ type: 'escort', who })}>{u.escort}</button>
        <button
          disabled={!['302', '303', '304', 'office'].includes(s.purser.zone)}
          onClick={async () => {
            await run({ type: 'isolate', who });
            await talk();
          }}
        >
          {u.isolate}
        </button>
        <button disabled={!s.people[who].held} onClick={() => run({ type: 'release', who })}>
          {u.release}
        </button>
      </div>
    </>
  );
}
function Line({ row, newReply, pose }: { row: Statement; newReply: boolean; pose?: PoseState }) {
  const { host, run } = useUi(),
    length = useSignal(newReply ? 0 : row.text.length),
    el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!newReply || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      length.value = row.text.length;
      return;
    }
    length.value = 0;
    const timer = setInterval(() => {
      length.value = Math.min(row.text.length, length.value + 2);
      if (length.value === row.text.length) clearInterval(timer);
    }, 32);
    return () => clearInterval(timer);
  }, [row.id, newReply]);
  useEffect(() => {
    el.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  const parts = sentences(row.text);
  const marked = host.snapshot.value.notebook.entries.filter((e) => e.statementId === row.id);
  async function clip(sentence: string) {
    const events = await run({ type: 'underline', id: row.id });
    if (events.some((e) => e.type === 'notice')) return;
    const entry = host.snapshot.value.notebook.entries.at(-1);
    if (entry?.statementId === row.id) {
      const notes = host.notes.value;
      host.notes.value = { ...notes, clips: { ...notes.clips, [entry.id]: sentence.trim() } };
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
            (e) => (host.notes.value.clips[e.id] ?? e.text) === sentence.trim(),
          );
          return (
            display && (
              <button
                class={clipped ? 'quote underlined' : 'quote'}
                disabled={clipped || length.value < offset}
                onClick={() => clip(sentence)}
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
export function Interview() {
  const { host, run, open, busy } = useUi(),
    s = host.snapshot.value,
    q = useSignal(''),
    item = useSignal(''),
    speech = useSignal<{ id: string; pose: PoseState } | null>(null);
  useEffect(
    () =>
      host.subscribe((e) => {
        if (e.type === 'speech') speech.value = e;
      }),
    [host],
  );
  return (
    <>
      <h2>{s.interview && names[s.interview]}</h2>
      <p class="meta">
        {u.paused} · {u.clip}
      </p>
      <div class="transcript">
        {s.history.length ? (
          s.history.map((row) => (
            <Line
              key={row.id}
              row={row}
              newReply={speech.value?.id === row.id}
              pose={speech.value?.id === row.id ? speech.value.pose : undefined}
            />
          ))
        ) : (
          <p>{u.historyEmpty}</p>
        )}
      </div>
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
        <button disabled={!item.value} onClick={() => run({ type: 'present', id: item.value })}>
          {u.present}
        </button>
        {s.interview === 'moon' && (
          <button onClick={() => run({ type: 'promise' })}>{u.promise}</button>
        )}
        <button onClick={() => open('camera')}>{u.camera}</button>
      </div>
    </>
  );
}
export function filterEntries(
  entries: Entry[],
  query: string,
  kind: string,
  person: string,
  from: string,
  to: string,
) {
  return entries.filter(
    (x) =>
      x.text.includes(query.trim()) &&
      (!kind || x.kind === kind) &&
      (!person || x.speaker === person) &&
      (!from || clock(x.t) >= from) &&
      (!to || clock(x.t) <= to),
  );
}
export function Notebook() {
  const { host, run } = useUi(),
    book = host.snapshot.value.notebook,
    q = useSignal(''),
    kind = useSignal(''),
    person = useSignal(''),
    from = useSignal(''),
    to = useSignal(''),
    a = useSignal(''),
    b = useSignal(''),
    tag = useSignal<LinkTag>('physical'),
    rel = useSignal<'confirm' | 'conflict'>('confirm');
  const entries = notebookEntries(book.entries, host.notes.value),
    options = entries.map((x) => ({ id: x.id, label: x.text })),
    filtered = filterEntries(entries, q.value, kind.value, person.value, from.value, to.value);
  return (
    <div class="spread">
      <section>
        <div class="filters">
          <label>
            {u.search}
            <input
              type="search"
              value={q.value}
              onInput={(e) => (q.value = e.currentTarget.value)}
            />
          </label>
          <Select
            label={u.kind}
            empty={u.all}
            value={kind.value}
            items={Object.entries(kinds).map(([id, label]) => ({ id, label }))}
            set={(v) => (kind.value = v)}
          />
          <Select
            label={u.person}
            empty={u.all}
            value={person.value}
            set={(v) => (person.value = v)}
            items={Object.entries(names).map(([id, label]) => ({ id, label }))}
          />
          {[from, to].map((sig, i) => {
            return (
              <label>
                {i ? u.until : u.from}
                <input
                  type="time"
                  value={sig.value}
                  onInput={(e) => (sig.value = e.currentTarget.value)}
                />
              </label>
            );
          })}
        </div>
        <div class="entries">
          {filtered.map((x) => (
            <article key={x.id}>
              <small>
                {clock(x.t)}　{kinds[x.kind]}　{x.speaker && names[x.speaker]}
              </small>
              <p>{x.text}</p>
              <label class="source-tag">
                {u.source}
                <select
                  value={host.notes.value.tags[x.id] ?? ''}
                  onChange={(e) => {
                    const notes = host.notes.value;
                    host.notes.value = {
                      ...notes,
                      tags: { ...notes.tags, [x.id]: e.currentTarget.value as LinkTag },
                    };
                  }}
                >
                  <option value="">{u.choose}</option>
                  {Object.entries(tags).map(([id, label]) => (
                    <option value={id}>[{label}]</option>
                  ))}
                </select>
              </label>
            </article>
          ))}
          {!filtered.length && <p>{book.entries.length ? u.noMatch : u.noEntries}</p>}
        </div>
      </section>
      <aside>
        <h3>{u.pin}</h3>
        <p>{u.pinHint}</p>
        <Select label={u.first} items={options} value={a.value} set={(v) => (a.value = v)} />
        <Select
          label={u.second}
          items={options.filter((x) => x.id !== a.value)}
          value={b.value}
          set={(v) => (b.value = v)}
        />
        <label>
          {u.source}
          <select
            value={tag.value}
            onChange={(e) => (tag.value = e.currentTarget.value as LinkTag)}
          >
            {Object.entries(tags).map(([id, label]) => (
              <option value={id}>[{label}]</option>
            ))}
          </select>
        </label>
        <label>
          {u.relation}
          <select
            value={rel.value}
            onChange={(e) => (rel.value = e.currentTarget.value as typeof rel.value)}
          >
            <option value="confirm">{u.confirm}</option>
            <option value="conflict">{u.conflict}</option>
          </select>
        </label>
        <button
          disabled={!a.value || !b.value || a.value === b.value}
          onClick={async () => {
            const from = a.value,
              to = b.value,
              relation = rel.value;
            const events = await run({ type: 'pin', from, to, tag: tag.value });
            if (events.some((e) => e.type === 'notice')) return;
            const notes = host.notes.value;
            host.notes.value = {
              ...notes,
              relations: { ...notes.relations, [pairKey(from, to)]: relation },
            };
          }}
        >
          {u.pin}
        </button>
        <h3>{u.links}</h3>
        {book.links.map((x) => (
          <article>
            <small>
              [{tags[x.tag]}] {u[host.notes.value.relations[pairKey(x.from, x.to)] ?? 'confirm']}
            </small>
            <p>{options.find((v) => v.id === x.from)?.label}</p>↕
            <p>{options.find((v) => v.id === x.to)?.label}</p>
          </article>
        ))}
      </aside>
    </div>
  );
}
