import type { ComponentChildren } from 'preact';
import { useSignal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { u, names } from '../content/ui';
import { gameText } from '../content/ui/game';
import type { Command, CharacterId, Event, InspectionEvent } from '../contracts/sim';
import type { Screen, UiHost } from './host';
import { clock } from './host';
import { Context, useUi } from './context';
import { DeckPlan } from './DeckPlan';
import { Notebook } from './Notebook';
import { locationPlate } from './scenes';
import { Prologue } from './Prologue';
import { Person } from './Person';
import { Interview } from './Interview';
import { Broadcast } from './Broadcast';
import { Cctv } from './Cctv';
import { Wait } from './Wait';
import { Viewfinder } from './Viewfinder';
import { Voyage } from './Voyage';
import { ReportForm } from './Report';
import { Settings } from './Settings';
import './overlay.css';
import './objects.css';
import './paper/paper.css';
import './paper/file.css';
import { InkFilters } from './paper/Ink';

const headings = { ...u, hud: u.case, map: u.plan };
const controls = 'button,input,textarea,select,summary';

function controlKey(element: HTMLElement) {
  const { object, person, spot, station } = element.dataset;
  return object ?? person ?? spot ?? station ?? element.getAttribute('aria-label') ?? element.textContent?.trim();
}

export function Overlay({
  host,
  worldControls,
}: {
  host: UiHost;
  worldControls?: ComponentChildren;
}) {
  const screen = useSignal<Screen>('title'),
    busy = useSignal(false),
    notice = useSignal(''),
    record = useSignal(''),
    exhibits = useSignal<InspectionEvent[]>([]),
    exhibitIndex = useSignal(0),
    accusation = useSignal<string>(),
    sub = useSignal(''),
    skip = useSignal(0),
    stack = useRef<{ screen: Screen; opener?: HTMLElement }[]>([]),
    restore = useRef<HTMLElement | undefined>(undefined),
    overlay = useRef<HTMLDivElement>(null),
    panel = useRef<HTMLDivElement>(null),
    subTimer = useRef(0),
    deltaTimer = useRef(0);
  const s = host.snapshot.value,
    page = screen.value,
    hud = page === 'hud',
    zone = host.ship.find((z) => z.id === s.purser.zone)!,
    focus = host.focus.value;
  const exhibit = exhibits.value[exhibitIndex.value];
  function activeControl() {
    const active = document.activeElement;
    return active instanceof HTMLElement && active.matches(controls) ? active : undefined;
  }
  function replace(next: Screen) {
    stack.current = [];
    restore.current = undefined;
    screen.value = next;
  }
  function open(next: Screen, opener = activeControl()) {
    if (next === screen.value) return;
    if (next === 'ending' || next === 'hud') return replace(next);
    stack.current.push({ screen: screen.value, opener });
    screen.value = next;
  }
  async function back() {
    if (busy.value) return;
    if (page === 'hud') return open('pause');
    if (page === 'interview') {
      await run({ type: 'endInterview' });
      if (host.snapshot.value.verdict) return;
    }
    if (page === 'ending' || page === 'title') return;
    const previous = stack.current.pop();
    restore.current = previous?.opener;
    screen.value = previous?.screen ?? 'hud';
  }
  function flash(t: string) {
    notice.value = t;
  }
  async function run(c: Command, opener = activeControl()): Promise<Event[]> {
    if (busy.value) return [{ type: 'notice', id: 'busy', text: u.busy }];
    busy.value = true;
    const before = host.snapshot.value.now;
    try {
      const result = await host.command(c);
      if (c.type === 'report' && result.some(event => event.type === 'ending')) {
        accusation.value = c.report.answers.culprit;
      }
      if (c.type === 'inspect' && !host.snapshot.value.verdict) {
        const inspections = result.filter(event => event.type === 'inspection');
        if (inspections.length) {
          exhibits.value = inspections;
          exhibitIndex.value = 0;
          open('record', opener);
        }
      }
      const diff = Math.round(host.snapshot.value.now - before);
      if (diff) {
        skip.value = diff;
        clearTimeout(deltaTimer.current);
        deltaTimer.current = window.setTimeout(() => (skip.value = 0), 4500);
      }

      return result;
    } catch {
      flash(u.error);
      return [{ type: 'notice', id: 'failed', text: u.error }];
    } finally {
      busy.value = false;
    }
  }
  async function interact(opener?: HTMLElement) {
    const f = host.focus.value;
    if (!f) return;
    if (f.kind === 'device') return open(f.screen, opener);
    if (f.kind === 'person') return open('person', opener);
    await run({ type: 'inspect', id: f.id }, opener);
  }
  useEffect(
    () =>
      host.subscribe((e, heard) => {
        if (e.type === 'observation') {
          sub.value = e.viaPhone ? e.text :
            (heard?.speaker && heard.clarity === 'high' ? names[heard.speaker] : u.unknown) +
            '　' +
            e.text +
            (heard?.clarity === 'low' ? '…' : '');
          clearTimeout(subTimer.current);
          subTimer.current = window.setTimeout(() => (sub.value = ''), 7200);
        }
        if (e.type === 'notice')
          flash(e.camera ? e.text + '　' + String(e.camera).padStart(2, '0') : e.text);
        if (e.type === 'ending') {
          notice.value = '';
          replace('ending');
        }
      }),
    [host],
  );
  useEffect(
    () => () => {
      clearTimeout(deltaTimer.current);
      clearTimeout(subTimer.current);
    },
    [],
  );
  useEffect(() => {
    sub.value = '';
    clearTimeout(subTimer.current);
  }, [s.purser.zone, s.purser.spot, page]);
  useLayoutEffect(() => {
    host.screenChanged(page);
    const opener = restore.current;
    restore.current = undefined;
    // Screen markup is recreated on return, so recover the control by its identity.
    const target = opener && (opener.isConnected ? opener :
      Array.from(overlay.current?.querySelectorAll<HTMLElement>(controls) ?? [])
        .find(control => control.tagName === opener.tagName && controlKey(control) === controlKey(opener)));
    const remainingExhibit = hud && opener?.dataset.object && exhibit
      ? Array.from(overlay.current?.querySelectorAll<HTMLElement>('[data-object]') ?? [])
        .find(control => control.dataset.object === exhibit.id)
      : undefined;
    (target ?? remainingExhibit ?? panel.current)?.focus();
  }, [page, host]);
  useLayoutEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.repeat || busy.value) return;
      if (e.key === 'Tab' && !hud && panel.current) {
        const items = Array.from(
          panel.current.querySelectorAll<HTMLElement>(
            'button:enabled,input:enabled,textarea:enabled,select:enabled,summary',
          ),
        );
        const visible = items.filter(item => item.getClientRects().length);
        const first = visible[0],
          last = visible.at(-1);
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === panel.current)
        ) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        void back();
        return;
      }
      if (
        !hud ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target instanceof HTMLElement && e.target.matches('input,textarea,select'))
      )
        return;
      switch (e.key.toLowerCase()) {
        case 'e':
          void interact();
          break;
        case 'n':
          open('notebook');
          break;
        case 'c':
          open('camera');
          break;
      }
    }
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [page, focus]);
  async function load() {
    try {
      if (await host.load()) {
        accusation.value = undefined;
        notice.value = '';
        sub.value = '';
        skip.value = 0;
        replace(
          host.snapshot.value.verdict
            ? 'ending'
            : host.snapshot.value.interview
              ? 'interview'
              : 'hud',
        );
      } else flash(u.noSave);
    } catch {
      flash(u.error);
    }
  }
  const prefs = host.preferences.value;
  useEffect(() => {
    if (!notice.value) return;
    const id = setTimeout(() => (notice.value = ''), 6500);
    return () => clearTimeout(id);
  }, [notice.value]);
  const btn = (next: Screen, label: string) => <button onClick={event => open(next, event.currentTarget)}>{label}</button>;
  const menu = (
    <div class="menu">
      {page === 'title' ? (
        <button
          class="primary"
          onClick={event => {
            host.restart();
            accusation.value = undefined;
            sub.value = '';
            notice.value = '';
            skip.value = 0;
            open('prologue', event.currentTarget);
          }}
        >
          {u.start}　→
        </button>
      ) : (
        <>
          <button class="primary" onClick={back}>
            {u.resume}
          </button>
          <button
            onClick={async () => {
              try {
                await host.save();
                flash(u.saved);
              } catch {
                flash(u.error);
              }
            }}
          >
            {u.save}
          </button>
        </>
      )}
      <button class="load-file" onClick={load}>{u.load}</button>
      {btn('settings', u.settings)}
      {btn('help', u.help)}
    </div>
  );
  const title = page === 'title',
    end = s.verdict?.ending;
  const accused = accusation.value ?? host.notes.value.draft.culprit;
  const wrong = accused && Object.hasOwn(gameText.wrongAccusation, accused)
    ? gameText.wrongAccusation[accused as keyof typeof gameText.wrongAccusation]
    : undefined;
  return (
    <Context.Provider value={{ host, screen, busy, notice, record, open, back, run }}>
      <div
        ref={overlay}
        data-ending={end} data-zone={s.purser.zone} data-screen={page}
        onPointerMove={e => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) e.currentTarget.style.setProperty('--drift', ((e.clientX / innerWidth - .5) * 7) + 'px'); }}
        class={'overlay ' + (hud ? 'explore' : 'modal')}
        style={{ '--location': 'url(' + (host.scenePlate?.(page === 'record' ? exhibit?.id : undefined) ?? '/assets/ui/' + locationPlate(s.purser.zone) + '.webp') + ')', '--type': prefs.textSize + '%', '--sub': prefs.subSize + '%' }}
      >
        <InkFilters />
        {!title && (
          <div class="clock">
            <strong>{clock(s.now)}</strong>
            <i />
            06:00 <small>{skip.value ? u.cost(skip.value) : !hud ? u.paused : ''}</small>
          </div>
        )}
        {hud ? (
          <>
            <div class="reticle" />
            <nav>
              {btn('notebook', u.notebook + '　N')}
              {btn('camera', u.camera + '　C')}
              {btn('pause', u.menu + '　Esc')}
            </nav>
            {worldControls}
            <div class="carried">
              {(Object.keys(s.people) as CharacterId[])
                .filter((id) => s.people[id].held === 'escort')
                .map((id) => (
                  <span>
                    {u.escorting} · {names[id]}
                  </span>
                ))}
              {s.possessions.map((x) => (
                <span>
                  {u.held} · {x.label}
                </span>
              ))}
            </div>
            <div class="lower">
              {sub.value && <p class="subtitle">{sub.value}</p>}
              {focus && (
                <button onClick={event => void interact(event.currentTarget)}>
                  <kbd>E</kbd>　
                  {focus.kind === 'device'
                    ? focus.label
                    : focus.kind === 'person'
                      ? focus.label + ' · ' + u.talk
                      : focus.id === 'gap'
                        ? u.gap
                        : focus.label + ' ' + u.inspect}
                </button>
              )}
            </div>
          </>
        ) : (
          <div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={headings[page]}
            tabIndex={-1}
            data-device={page === 'record' ? exhibit?.id : undefined}
            class={'panel ' + page}
          >
            <header>
              {!['title', 'ending'].includes(page) && (
                <button onClick={back}>
                  {page === 'interview' ? u.closeInterview : u.back}　↵
                </button>
              )}
            </header>
            <div class="object-body" key={page}>
              <h1>{title ? u.title : headings[page]}</h1>
              {title && (
                <>
                  <p class="titlecase">{u.case}</p>
                  {menu}
                  <div class="sailing">
                    <span>23:00　{u.departure}</span>
                    <i />
                    <span>06:00　{u.arrival}</span>
                  </div>
                </>
              )}
              {page === 'prologue' && <Prologue begin={() => replace('hud')} />}
              {page === 'pause' && menu}
              {page === 'settings' && <><figure class="settings-plate"><img src="/assets/ui/title.webp" alt={u.crossing}/><figcaption>{u.route}</figcaption></figure><Settings /></>}
              {page === 'help' && <dl class="key-plate">
                {u.keys.map(([key, action]) => <div><dt>{key}</dt><dd>{action}</dd></div>)}
              </dl>}
              {page === 'person' && <Person />}
              {page === 'interview' && <Interview />}
              {page === 'notebook' && <Notebook />}
              {page === 'map' && <DeckPlan navigate />}
              {(page === 'camera' || page === 'footage') && <Viewfinder initialTarget={stack.current.at(-1)?.screen === 'record' ? exhibit?.id : undefined} />}
              {page === 'record' && (
                <>
                  <blockquote>{exhibit?.text ?? record.value}</blockquote>
                  {btn('camera', u.camera)}
                  {exhibitIndex.value + 1 < exhibits.value.length &&
                    <button onClick={() => exhibitIndex.value++}>{gameText.nextExhibit}</button>}
                </>
              )}
              {page === 'cctv' && <Cctv />}
              {page === 'wait' && <Wait />}
              {page === 'broadcast' && <Broadcast />}
              {page === 'report' && <ReportForm />}
              {page === 'ending' && end && (
                <>
                  <h2>{u.endName[end]}</h2>
                  <blockquote>{end === 'misidentification' ? wrong ?? u.endDesc[end] : u.endDesc[end]}</blockquote>
                  {btn('log', u.log)}
                  <button onClick={() => replace('title')}>{u.newGame}</button>
                </>
              )}
              {page === 'log' && <Voyage />}
            </div>
          </div>
        )}
        <div role="status" class="notice">
          {notice.value || (busy.value && u.busy)}
        </div>
        {hud && (
          <small class="location">
            {zone.deck ? zone.deck + u.deck : u.deck0}　/　{zone.label}
          </small>
        )}
      </div>
    </Context.Provider>
  );
}
