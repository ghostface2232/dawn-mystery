import { useSignal } from '@preact/signals';
import { u, names, sources } from '../content/ui';
import type { CharacterId, Report, RumorTree } from '../contracts/sim';
import { clock, notebookEntries } from './host';
import { TrackChart } from './TrackChart';
import { Select, useUi } from './context';
export function ReportForm() {
  const { host, run } = useUi(),
    review = useSignal(false),
    values = host.notes.value.draft;
  const entries = notebookEntries(host.snapshot.value.notebook.entries, host.notes.value).map(
    (e) => ({ id: e.id, label: e.text }),
  );
  const fields = host.reportFields,
    complete = fields.every((f) => values[f.id]) && values.evidence1 !== values.evidence2;
  function submit() {
    const report: Report = {
      answers: {},
      conduct: {},
      evidence: [values.evidence1!, values.evidence2!],
    };
    for (const f of fields) {
      if (f.target === 'answer') report.answers[f.id] = values[f.id]!;
      if (f.character) report.conduct[f.character] = values[f.id]!;
    }
    return run({ type: 'report', report });
  }
  return (
    <>
      {[false, true].map((part) => (
        <section>
          <h3>{part ? u.part2 : u.part1}</h3>
          <div class="formgrid">
            {fields
              .filter((f) => (f.target === 'conduct') === part)
              .map((f) => {
                const options =
                  f.target === 'evidence'
                    ? entries.filter(
                        (x) => x.id !== values[f.id === 'evidence1' ? 'evidence2' : 'evidence1'],
                      )
                    : f.options;
                return review.value ? (
                  <article>
                    <small>{f.label}</small>
                    <p>{options.find((x) => x.id === values[f.id])?.label}</p>
                  </article>
                ) : (
                  <Select
                    key={f.id}
                    id={f.id}
                    label={f.label}
                    items={options}
                    value={values[f.id] ?? ''}
                    set={(v) =>
                      (host.notes.value = { ...host.notes.value, draft: { ...values, [f.id]: v } })
                    }
                  />
                );
              })}
          </div>
        </section>
      ))}
      <footer>
        {review.value && <button onClick={() => (review.value = false)}>{u.back}</button>}
        <button
          disabled={!complete}
          onClick={() => (review.value ? submit() : (review.value = true))}
        >
          {review.value ? u.submit : u.review}
        </button>
      </footer>
    </>
  );
}
export function Voyage() {
  const { host } = useUi(),
    log = host.voyage(),
    now = Math.floor(host.snapshot.value.now),
    time = useSignal(now),
    person = useSignal<CharacterId>('moon');
  if (!log) return <p>{u.none}</p>;
  const ids = Object.keys(log.ledgers) as CharacterId[],
    zone = (id: string) => host.ship.find((z) => z.id === id),
    rows = log.ledgers[person.value].filter((m) => m.t <= time.value);
  const memories = new Map(
    Object.values(log.ledgers)
      .flat()
      .map((m) => [m.id, m]),
  );
  const roots = log.rumors.filter((node) => {
    const memory = memories.get(node.id);
    if (!memory || memory.t > time.value) return false;
    return (
      ['hearsay', 'message', 'broadcast'].includes(memory.source) ||
      node.children.some((child) => (memories.get(child.id)?.t ?? Infinity) <= time.value)
    );
  });
  function chain(node: RumorTree) {
    const m = memories.get(node.id);
    if (!m || m.t > time.value) return null;
    return (
      <li>
        <small>
          {clock(m.t)}　
          {!m.parentId && m.speaker && m.speaker !== node.owner && names[m.speaker] + ' → '}
          {names[node.owner]}
        </small>
        　{m.content}
        {node.children.length > 0 && <ul>{node.children.map(chain)}</ul>}
      </li>
    );
  }
  return (
    <>
      <label>
        {u.selectTime}　{clock(time.value)}
        <input
          type="range"
          min="-70"
          max={now}
          value={time.value}
          onInput={(e) => (time.value = +e.currentTarget.value)}
        />
      </label>
      <TrackChart
        tracks={log.tracks}
        ship={host.ship}
        people={ids}
        time={time.value}
        end={now}
        select={(n) => (time.value = n)}
      />
      <div class="deckmap">
        {[3, 2, 1, 0].map((deck) => (
          <div>
            <small>{deck ? deck + u.deck : u.deck0}</small>
            {ids.map((id) => {
              const f = log.tracks[id].findLast((f) => f.t <= time.value);
              return (
                f &&
                zone(f.zone)?.deck === deck && (
                  <button aria-pressed={person.value === id} onClick={() => (person.value = id)}>
                    {names[id]} · {zone(f.zone)?.label}
                  </button>
                )
              );
            })}
          </div>
        ))}
      </div>
      <label>
        {u.person}
        <select
          value={person.value}
          onChange={(e) => (person.value = e.currentTarget.value as CharacterId)}
        >
          {ids.map((id) => (
            <option value={id}>{names[id]}</option>
          ))}
        </select>
      </label>
      <div class="spread">
        <section>
          <h3>{u.track}</h3>
          {log.tracks[person.value]
            .filter((f) => f.t <= time.value)
            .map((f) => (
              <p>
                {clock(f.t)}　{zone(f.zone)?.label} · {f.activity}
              </p>
            ))}
        </section>
        <section>
          <h3>{u.ledger}</h3>
          {rows.map((m) => (
            <article>
              <small>
                {clock(m.t)}　[{sources[m.source]}]　{m.speaker && names[m.speaker]}
              </small>
              <p>{m.content}</p>
              {m.quote && <q>{m.quote}</q>}
            </article>
          ))}
        </section>
      </div>
      <h3>{u.rumors}</h3>
      <ul class="chains">{roots.map(chain)}</ul>
      {!roots.length && <p>{u.noRumors}</p>}
    </>
  );
}
