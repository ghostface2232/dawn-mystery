import { useSignal } from '@preact/signals';
import { u, names, sources } from '../content/ui';
import type { CharacterId, RumorTree } from '../contracts/sim';
import { clock } from './host';
import { TrackChart } from './TrackChart';
import { useUi } from './context';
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
    <div class="voyage-spread"><section class="map-leaf"><h2>{u.log}</h2>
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
        selected={person.value}
        select={id => person.value = id}
      />
      <div class="crew-key">{ids.map((id, index) => <button
        aria-pressed={person.value === id} onClick={() => person.value = id}>
        {index + 1}　{names[id]}
      </button>)}</div>
      <h3>{u.rumors}</h3>
      <ul class="chains">{roots.map(chain)}</ul>
      {!roots.length && <p>{u.noRumors}</p>}
      </section><section class="memory-leaf">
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
      <div class="ledger-pages">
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
      </section></div>
  );
}
