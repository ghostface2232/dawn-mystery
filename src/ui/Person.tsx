import { u, names } from '../content/ui';
import { useUi } from './context';
import { Portrait } from './Portrait';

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
      <Portrait who={who}/><h2>{names[who]}</h2>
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
