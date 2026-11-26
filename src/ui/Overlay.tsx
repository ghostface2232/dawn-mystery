import type { ComponentChildren } from 'preact';
import { useSignal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { u, names } from '../content/ui';
import type { Command, CharacterId, Event } from '../contracts/sim';
import type { Screen, UiHost } from './host';
import { clock } from './host';
import { Context, useUi } from './context';
import { Person, Interview, Notebook } from './Investigation';
import { Broadcast, Cctv, Wait, Viewfinder } from './Devices';
import { ReportForm, Voyage } from './Report';
import './overlay.css';

function Settings() {
  const { host } = useUi(),
    p = host.preferences.value,
    status = useSignal('…');
  useEffect(() => {
    let active = true;
    host
      .brainStatus()
      .then((s) => {
        if (active) status.value = s.mode === 'llm' ? u.live : u.scripted;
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
const headings = { ...u, hud: u.case };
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
    sub = useSignal(''),
    skip = useSignal(0),
    stack = useRef<Screen[]>([]),
    panel = useRef<HTMLDivElement>(null),
    subTimer = useRef(0),
    deltaTimer = useRef(0);
  const s = host.snapshot.value,
    page = screen.value,
    hud = page === 'hud',
    zone = host.ship.find((z) => z.id === s.purser.zone)!,
    focus = host.focus.value;
  function replace(next: Screen) {
    stack.current = [];
    screen.value = next;
  }
  function open(next: Screen) {
    if (next === screen.value) return;
    if (next === 'ending' || next === 'hud') return replace(next);
    stack.current.push(screen.value);
    screen.value = next;
  }
  async function back() {
    if (busy.value) return;
    if (page === 'hud') return open('pause');
    if (page === 'interview') {
      await run({ type: 'endInterview' });
      return replace(host.snapshot.value.verdict ? 'ending' : 'hud');
    }
    if (page === 'ending' || page === 'title') return;
    screen.value = stack.current.pop() ?? 'hud';
  }
  function flash(t: string) {
    notice.value = t;
  }
  async function run(c: Command): Promise<Event[]> {
    if (busy.value) return [{ type: 'notice', id: 'busy', text: u.busy }];
    busy.value = true;
    const before = host.snapshot.value.now;
    try {
      const result = await host.command(c);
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
  async function interact() {
    const f = host.focus.value;
    if (!f) return;
    if (f.kind === 'device') return open(f.screen);
    if (f.kind === 'person') return open('person');
    const es = await run({ type: 'inspect', id: f.id });
    const e = es.find((x) => x.type === 'inspection');
    if (e && !host.snapshot.value.verdict) {
      record.value = e.text;
      open('record');
    }
  }
  useEffect(
    () =>
      host.subscribe((e, heard) => {
        if (e.type === 'observation') {
          sub.value =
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
  useLayoutEffect(() => {
    host.screenChanged(page);
    const last = document.activeElement as HTMLElement | null;
    if (!hud) panel.current?.focus();
    return () => {
      if (last?.isConnected) last.focus();
    };
  }, [page, host]);
  useLayoutEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.repeat || busy.value) return;
      if (e.key === 'Tab' && !hud && panel.current) {
        const items = Array.from(
          panel.current.querySelectorAll<HTMLElement>(
            'button:enabled,input:enabled,textarea:enabled,select:enabled',
          ),
        );
        const first = items[0],
          last = items.at(-1);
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
  const btn = (next: Screen, label: string) => <button onClick={() => open(next)}>{label}</button>;
  const menu = (
    <div class="menu">
      {page === 'title' ? (
        <button
          class="primary"
          onClick={() => {
            host.restart();
            sub.value = '';
            notice.value = '';
            skip.value = 0;
            open('prologue');
          }}
        >
          {u.start}　→
        </button>
      ) : (
        <>
          <button class="primary" onClick={() => replace('hud')}>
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
      <button onClick={load}>{u.load}</button>
      {btn('settings', u.settings)}
      {btn('help', u.help)}
    </div>
  );
  const title = page === 'title',
    end = s.verdict?.ending;
  return (
    <Context.Provider value={{ host, screen, busy, notice, record, open, back, run }}>
      <div
        class={'overlay ' + (hud ? 'explore' : 'modal')}
        style={{ '--type': prefs.textSize + '%', '--sub': prefs.subSize + '%' }}
      >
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
                <button onClick={interact}>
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
            class={'panel ' + page}
          >
            <header>
              <small>
                {u.crossing}　/　{u.route}
              </small>
              {!['title', 'ending'].includes(page) && (
                <button onClick={back}>
                  {page === 'interview' ? u.closeInterview : u.back}　↵
                </button>
              )}
            </header>
            <div class="paperbody" key={page}>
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
              {page === 'prologue' && (
                <>
                  <h3>{u.captain}</h3>
                  <blockquote>{u.order}</blockquote>
                  <h3>{u.call}</h3>
                  <blockquote>{u.pressure}</blockquote>
                  <button class="primary" onClick={() => replace('hud')}>
                    {u.next}　→
                  </button>
                </>
              )}
              {page === 'pause' && menu}
              {page === 'settings' && <Settings />}
              {page === 'help' && <p>{u.helpText}</p>}
              {page === 'person' && <Person />}
              {page === 'interview' && <Interview />}
              {page === 'notebook' && <Notebook />}
              {(page === 'camera' || page === 'footage') && <Viewfinder />}
              {page === 'record' && (
                <>
                  <blockquote>{record.value}</blockquote>
                  {btn('camera', u.camera)}
                </>
              )}
              {page === 'cctv' && <Cctv />}
              {page === 'wait' && <Wait />}
              {page === 'broadcast' && <Broadcast />}
              {page === 'report' && <ReportForm />}
              {page === 'ending' && end && (
                <>
                  <h2>{u.endName[end]}</h2>
                  <blockquote>{u.endDesc[end]}</blockquote>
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
