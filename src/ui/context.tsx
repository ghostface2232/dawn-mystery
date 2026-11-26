import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Signal } from '@preact/signals';
import type { Command, Event, Option } from '../contracts/sim';
import type { UiHost, Screen } from './host';
import { u } from '../content/ui';
export interface Controls {
  host: UiHost;
  screen: Signal<Screen>;
  busy: Signal<boolean>;
  notice: Signal<string>;
  open(s: Screen, opener?: HTMLElement): void;
  back(): void;
  run(c: Command, opener?: HTMLElement): Promise<Event[]>;
  record: Signal<string>;
}
export const Context = createContext<Controls | null>(null);
export function useUi() {
  return useContext(Context)!;
}
export function Select({
  label,
  value,
  items,
  set,
  empty = u.choose,
  id,
}: {
  label: string;
  value: string;
  items: Option[];
  set: (v: string) => void;
  empty?: string;
  id?: string;
}) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        data-field={id}
        value={value}
        onChange={(e) => set(e.currentTarget.value)}
      >
        <option value="">{empty}</option>
        {items.map((x) => (
          <option key={x.id} value={x.id}>
            {x.label}
          </option>
        ))}
      </select>
    </label>
  );
}
