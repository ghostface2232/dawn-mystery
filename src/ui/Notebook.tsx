import { useSignal } from '@preact/signals';
import { u, kinds, tags, names } from '../content/ui';
import { gameText } from '../content/ui/game';
import type { CharacterId, Entry, LinkTag } from '../contracts/sim';
import { clock, pairKey, notebookEntries } from './host';
import { Select, useUi } from './context';
import { DeckPlan } from './DeckPlan';
import { Portrait } from './Portrait';
import { locationPlate } from './scenes';
import { Written } from './paper/Ink';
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
type Leaf = 'index' | 'map' | 'clips' | 'links';

export function Notebook() {
  const { host, run, open } = useUi(),
    book = host.snapshot.value.notebook,
    leaf = useSignal<Leaf>('clips'),
    q = useSignal(''),
    kind = useSignal(''),
    person = useSignal(''),
    from = useSignal(''),
    to = useSignal(''),
    pinsOpen = useSignal(!book.links.length),
    a = useSignal(''),
    b = useSignal(''),
    tag = useSignal<LinkTag>('physical'),
    rel = useSignal<'confirm' | 'conflict'>('confirm');
  const entries = notebookEntries(book.entries, host.notes.value),
    options = entries.map((x) => ({ id: x.id, label: x.text })),
    filtered = filterEntries(entries, q.value, kind.value, person.value, from.value, to.value);
  const characters = Object.keys(host.snapshot.value.people) as CharacterId[];
  const sections: [Leaf, string][] = [
    ['index', u.contents],
    ['map', u.plan],
    ['clips', u.notebook],
    ['links', u.links],
  ];

  function turnTo(id: Leaf) {
    leaf.value = id;
    person.value = '';
  }

  function personPage(id: CharacterId) {
    person.value = id;
    leaf.value = 'clips';
  }

  const onPerson = characters.includes(person.value as CharacterId);
  const sheetKey = onPerson ? person.value : leaf.value;
  const pageNumber = onPerson
    ? sections.length + characters.indexOf(person.value as CharacterId) + 1
    : sections.findIndex(([id]) => id === leaf.value) + 1;

  const filters = (
    <details class="filters-fold">
      <summary class="printed">{u.search}</summary>
      <div class="filters">
        <label>
          {u.search}
          <input type="search" value={q.value} onInput={(e) => (q.value = e.currentTarget.value)} />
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
        {[from, to].map((sig, i) => (
          <label>
            {i ? u.until : u.from}
            <input type="time" value={sig.value} onInput={(e) => (sig.value = e.currentTarget.value)} />
          </label>
        ))}
      </div>
    </details>
  );

  const clips = (
    <div class="entries">
      {[...filtered].reverse().map((x) => (
        <article key={x.id} class={x.kind + (x.kind === 'record' ? ' slip' : '')}>
          {x.kind === 'photo' && (
            <figure class="snapshot">
              <img alt="" src={host.notes.value.photos?.[x.id] ?? ('/assets/ui/' + locationPlate(x.at?.zone ?? host.snapshot.value.purser.zone) + '.webp')} />
            </figure>
          )}
          <div class="entry-text">
            <small class="printed">
              {clock(x.t)}　{kinds[x.kind]}　{x.speaker && names[x.speaker]}
            </small>
            <p class={x.kind === 'overheard' ? 'hand pencil' : x.kind === 'record' ? 'printed' : 'hand'}>
              {x.kind === 'record' ? x.text : <Written text={x.text} seed={x.id} tool={x.kind === 'overheard' ? 'pencil' : 'pen'} />}
            </p>
          </div>
          <label class={'source-tag' + (host.notes.value.tags[x.id] ? ' stamped' : '')}>
            <span class="printed">{u.source}</span>
            <select
              class="stamp"
              value={host.notes.value.tags[x.id] ?? ''}
              onChange={(e) => {
                const notes = host.notes.value;
                host.notes.value = {
                  ...notes,
                  tags: { ...notes.tags, [x.id]: e.currentTarget.value as LinkTag },
                };
              }}
            >
              <option value="">{u.unstamped}</option>
              {Object.entries(tags).map(([id, label]) => (
                <option value={id}>[{label}]</option>
              ))}
            </select>
          </label>
        </article>
      ))}
      {!filtered.length && <p class="hand pencil empty-page">{book.entries.length ? u.noMatch : u.noEntries}</p>}
    </div>
  );

  const archive = (
    <details class="archive" open={onPerson}>
      <summary class="printed">{u.interview}</summary>
      {host.snapshot.value.history.filter(row => !person.value || row.speaker === person.value).map(row => (
        <article>
          <small class="printed">{clock(row.t)}　{names[row.speaker]}</small>
          <p class="hand">{row.text}</p>
        </article>
      ))}
    </details>
  );

  const links = (
    <aside class="links-page">
      <details open={pinsOpen.value} onToggle={event => pinsOpen.value = event.currentTarget.open}>
        <summary class="printed">{u.pinHint}</summary>
        <Select label={u.first} items={options} value={a.value} set={(v) => (a.value = v)} />
        <Select
          label={u.second}
          items={options.filter((x) => x.id !== a.value)}
          value={b.value}
          set={(v) => (b.value = v)}
        />
        <label>
          {u.source}
          <select value={tag.value} onChange={(e) => (tag.value = e.currentTarget.value as LinkTag)}>
            {Object.entries(tags).map(([id, label]) => (
              <option value={id}>[{label}]</option>
            ))}
          </select>
        </label>
        <label>
          {u.relation}
          <select value={rel.value} onChange={(e) => (rel.value = e.currentTarget.value as typeof rel.value)}>
            <option value="confirm">{u.confirm}</option>
            <option value="conflict">{u.conflict}</option>
          </select>
        </label>
        <button
          disabled={!a.value || !b.value || a.value === b.value}
          onClick={async () => {
            const first = a.value;
            const second = b.value;
            const relation = rel.value;
            const events = await run({ type: 'pin', from: first, to: second, tag: tag.value });
            if (events.some((e) => e.type === 'notice')) return;
            pinsOpen.value = false;
            const notes = host.notes.value;
            host.notes.value = {
              ...notes,
              relations: { ...notes.relations, [pairKey(first, second)]: relation },
            };
          }}
        >
          {u.pin}
        </button>
      </details>
      <div class="thread-board">
        {book.links.map((x) => {
          const relation = host.notes.value.relations[pairKey(x.from, x.to)] ?? 'confirm';
          return (
            <article class="thread-pair">
              <small>
                <span class="stamp">{tags[x.tag]}</span>
                <span class={'stamp' + (relation === 'conflict' ? ' crimson' : '')}>{u[relation]}</span>
              </small>
              <p class="slip"><span class="hand">{options.find((v) => v.id === x.from)?.label}</span></p>
              <p class="slip"><span class="hand">{options.find((v) => v.id === x.to)?.label}</span></p>
            </article>
          );
        })}
        {!book.links.length && <p class="hand pencil empty-page">{u.noEntries}</p>}
      </div>
    </aside>
  );

  return <>
    <nav class="book-tabs" aria-label={u.contents}>
      {sections.map(([id, title]) => (
        <button aria-pressed={!onPerson && leaf.value === id} onClick={() => turnTo(id)}>
          {title}
        </button>
      ))}
      {characters.map(id => (
        <button aria-pressed={person.value === id} onClick={() => personPage(id)}>
          {names[id]}
        </button>
      ))}
      <button disabled={host.snapshot.value.purser.zone !== 'office' || !!host.snapshot.value.interview}
        onClick={event => open('report', event.currentTarget)}>
        {u.report}<small class="report-location">{gameText.reportAtOffice}</small>
      </button>
    </nav>
    {/* One sheet at a time; a new key lets the flip-over animation run. */}
    <div class="sheet leaf" key={sheetKey} data-leaf={sheetKey}>
      <div class="sheet-body">
        <div class="sheet-head printed">
          <span>{onPerson ? names[person.value as CharacterId] : sections.find(([id]) => id === leaf.value)?.[1]}</span>
          <span>{pageNumber}</span>
        </div>
        {onPerson ? (
          <>
            <Portrait who={person.value as CharacterId} />
            {clips}
            {archive}
          </>
        ) : leaf.value === 'map' ? (
          <DeckPlan navigate={!host.snapshot.value.interview} />
        ) : leaf.value === 'index' ? (
          <div class="contents-page">
            <ol>
              {sections.filter(([id]) => id !== 'index').map(([id, title]) => (
                <li><button class="hand" onClick={() => turnTo(id)}>{title}</button></li>
              ))}
            </ol>
            <h3 class="printed">{u.people}</h3>
            <ol>
              {characters.map(id => <li><button class="hand" onClick={() => personPage(id)}>{names[id]}</button></li>)}
            </ol>
          </div>
        ) : leaf.value === 'links' ? links : (
          <>
            {filters}
            {clips}
            {archive}
          </>
        )}
      </div>
    </div>
  </>;
}
