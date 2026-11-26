import { afterEach, expect, it, vi } from 'vitest';
import { ScriptedBrain } from '../llm/scripted';

vi.mock('../llm', () => ({ createBrain: () => new ScriptedBrain() }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('requires a close view from the railing to watch for Kang', async () => {
  const storage = new Map<string, string>();
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('window', Object.assign(new EventTarget(), { setInterval: vi.fn() }));
  vi.stubGlobal('localStorage', { setItem: (key: string, value: string) => storage.set(key, value) });
  const { host, distant } = await import('./host');
  host.screenChanged('hud');
  await host.command({ type: 'position', zone: 'landing', spot: 'rail-hide' });
  for (const steppedBack of [false, true]) {
    distant.value = steppedBack;
    await host.command({ type: 'perception', visible: {} });
    await host.save();
    const saved = JSON.parse(storage.get('saebyeok.game.v1')!);
    expect(JSON.parse(saved.state).watching).toBe(!steppedBack);
  }
});
