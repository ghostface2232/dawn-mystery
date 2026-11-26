import type { ReadonlySignal, Signal } from '@preact/signals';
import type {
  Camera,
  CharacterId,
  Command,
  Entry,
  Event,
  LinkTag,
  SpeakerId,
  FootageEvent,
  Simulation,
  Snapshot,
} from '../contracts/sim';

export type Screen =
  | 'title'
  | 'prologue'
  | 'hud'
  | 'person'
  | 'interview'
  | 'map'
  | 'notebook'
  | 'camera'
  | 'footage'
  | 'cctv'
  | 'broadcast'
  | 'wait'
  | 'report'
  | 'ending'
  | 'log'
  | 'pause'
  | 'settings'
  | 'help'
  | 'record';
export type Focus =
  | { kind: 'person'; id: CharacterId; label: string }
  | { kind: 'object'; id: string; label: string }
  | {
      kind: 'device';
      screen: 'cctv' | 'broadcast' | 'wait' | 'report' | 'camera' | 'footage';
      label: string;
    }
  | null;
export interface Preferences {
  sensitivity: number;
  roll: boolean;
  textSize: number;
  subSize: number;
}
export interface Notes {
  photos?: Record<string, string>;
  clips: Record<string, string>;
  clipStarts?: Record<string, number>;
  tags: Record<string, LinkTag>;
  relations: Record<string, 'confirm' | 'conflict'>;
  draft: Record<string, string>;
}
export interface UiHost extends Pick<
  Simulation,
  'ship' | 'interactables' | 'reportFields' | 'voyage' | 'brainStatus'
> {
  snapshot: ReadonlySignal<Snapshot>;
  focus: Signal<Focus>;
  streaming?: ReadonlySignal<string>;
  /** Exhibit currently resolved at the viewfinder crosshair. */
  framedTarget?: ReadonlySignal<string | null>;
  longDistanceTravel?: boolean;
  scenePlate?(exhibit?: string): string;
  preferences: Signal<Preferences>;
  notes: Signal<Notes>;
  subscribe(
    listener: (event: Event, heard?: { speaker?: SpeakerId; clarity: 'low' | 'high' }) => void,
  ): () => void;
  command(command: Command): Promise<Event[]>;
  /** The world releases pointer lock for every screen other than the exploration HUD. */
  screenChanged(screen: Screen): void;
  /** Mount the world renderer's view in this slot and release it on scrub or dismissal. */
  mountFrame(
    slot: HTMLDivElement,
    camera: Camera | 'original' | 'device',
    time: number,
    footage?: FootageEvent,
    target?: string,
  ): () => void;
  save(): Promise<void>;
  load(): Promise<boolean>;
  restart(): void;
}
export function clock(t: number) {
  const n = ((Math.floor(t) % 1440) + 1440) % 1440;
  return [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, '0')).join(':');
}
export const emptyNotes = (): Notes => ({ clips: {}, tags: {}, relations: {}, draft: {} });
export const defaultPreferences: Preferences = {
  sensitivity: 50,
  roll: true,
  textSize: 100,
  subSize: 100,
};
export function notebookEntries(entries: Entry[], notes: Notes): Entry[] {
  return entries.map(entry => {
    const sentence = notes.clips[entry.id]?.trim();
    if (!sentence) return entry;
    const start = notes.clipStarts?.[entry.id] ?? entry.text.indexOf(sentence);
    if (start < 0 || !entry.text.startsWith(sentence, start)) return entry;
    const text = entry.text.slice(0, start) + '【' + sentence + '】' + entry.text.slice(start + sentence.length);
    return { ...entry, text };
  });
}
export function sentences(text: string) {
  return Array.from(
    new Intl.Segmenter('ko', { granularity: 'sentence' }).segment(text),
    (s) => s.segment,
  );
}
export const pairKey = (a: string, b: string) => JSON.stringify([a, b].sort());
