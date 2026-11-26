import { useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { u } from '../content/ui';

export function Prologue({ begin }: { begin: () => void }) {
  const channel = useSignal<'radio' | 'phone'>('radio');
  useEffect(() => {
    if (channel.value !== 'radio') return;
    const timer = setTimeout(() => channel.value = 'phone', 9500);
    return () => clearTimeout(timer);
  }, [channel.value]);
  return <>
    <div class="handsets">
      <button aria-pressed={channel.value === 'radio'} onClick={() => channel.value = 'radio'}>
        {u.captain}
      </button>
      <button aria-pressed={channel.value === 'phone'} onClick={() => channel.value = 'phone'}>
        {u.call}
      </button>
    </div>
    <section class="transmission" aria-live="polite">
      <h3>{channel.value === 'radio' ? u.captain : u.call}</h3>
      <blockquote key={channel.value}>{channel.value === 'radio' ? u.order : u.pressure}</blockquote>
    </section>
    <button class="primary" onClick={begin}>{u.next}　→</button>
  </>;
}
