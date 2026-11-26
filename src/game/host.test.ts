import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('requires a close view from the railing to watch for Kang', async () => {
  const storage = new Map<string, string>();
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('window', Object.assign(new EventTarget(), { setInterval: vi.fn() }));
  vi.stubGlobal('localStorage', { setItem: (key: string, value: string) => storage.set(key, value) });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 404 })));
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

it('uses the scripted brain after a missing status response until settings refresh it', async () => {
  const fetchProxy = vi.fn(async () => new Response(null, { status: 404 }));
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('window', Object.assign(new EventTarget(), { setInterval: vi.fn(), setTimeout }));
  vi.stubGlobal('localStorage', { setItem: vi.fn() });
  vi.stubGlobal('fetch', fetchProxy);
  const { host } = await import('./host');
  expect(await host.brainStatus()).toMatchObject({ mode: 'scripted' });
  await host.command({ type: 'position', zone: 'lounge', spot: 'lounge' });
  await host.command({ type: 'interview', who: 'seo' });
  for (const text of ['00:15에 찍은 사진을 보여 주실 수 있습니까?', '00:15 사진']) {
    const events = await host.command({ type: 'ask', text });
    expect(events).toContainEqual(expect.objectContaining({ type: 'speech', text: expect.stringContaining('확인하신 자료') }));
  }
  expect(fetchProxy.mock.calls).toHaveLength(1);
  host.screenChanged('settings');
  expect(await host.brainStatus()).toMatchObject({ mode: 'scripted' });
  expect(fetchProxy.mock.calls).toHaveLength(2);
});
