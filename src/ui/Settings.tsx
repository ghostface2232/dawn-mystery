import { useEffect } from 'preact/hooks';
import { useSignal } from '@preact/signals';
import { u } from '../content/ui';
import { useUi } from './context';

export function Settings() {
  const { host } = useUi(),
    p = host.preferences.value,
    status = useSignal('…');
  useEffect(() => {
    let active = true;
    host
      .brainStatus()
      .then((s) => {
        if (active) status.value = [s.mode === 'llm' ? u.live : u.scripted, s.model].filter(Boolean).join(' · ');
      })
      .catch(() => (status.value = u.error));
    return () => {
      active = false;
    };
  }, [host]);
  return (
    <div class="settings">
      {(['sensitivity', 'textSize', 'subSize'] as const).map((k) => (
        <label>
          {u[k]} <output>{p[k]}%</output>
          <input
            type="range"
            min={k === 'sensitivity' ? 1 : 85}
            max={k === 'sensitivity' ? 100 : 150}
            value={p[k]}
            onInput={(e) => (host.preferences.value = { ...p, [k]: +e.currentTarget.value })}
          />
        </label>
      ))}
      <label>
        <input
          type="checkbox"
          checked={p.roll}
          onChange={(e) => (host.preferences.value = { ...p, roll: e.currentTarget.checked })}
        />
        {u.roll}
      </label>
      <p>
        {u.model}　<strong>{status.value}</strong>
      </p>
    </div>
  );
}
