import { expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { objects } from '../../src/content/case/evidence.ts';
import { ScriptedBrain } from '../../src/llm/scripted.ts';
import { loadSimulation } from '../../src/sim/index.ts';
import { initial } from '../../src/sim/state.ts';

const readManifest = async name =>
  JSON.parse(await readFile(new URL('../../src/content/scenes/' + name + '.json', import.meta.url), 'utf8'));
const { zones } = await readManifest('ship');
const art = new Map((await readManifest('evidence')).map(row => [row.id, row.plate]));
const viewports = [[1280, 720], [1920, 1080], [2560, 1440]];

export async function checkManifest({ page, back, click, shot }) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  async function load(state, distant = false) {
    await page.evaluate(({ state, distant }) => {
      localStorage.setItem('saebyeok.game.v1', JSON.stringify({ state: JSON.stringify(state), distant }));
    }, { state, distant });
    await click('메뉴', false);
    await click('기록 불러오기');
    await expect(page.locator('.overlay')).toHaveAttribute('data-screen', 'hud');
  }
  function at(zone, spot, now = 100) {
    const state = initial(7);
    state.now = now;
    state.tracks.purser.push({ t: now, zone, spot });
    return state;
  }
  const issues = [];
  async function measure(zone, spot, distant) {
    await expect(page.locator('.overlay')).toHaveAttribute('data-zone', zone);
    await expect(page.locator('.scene')).toHaveAttribute('data-view', spot);
    for (const [width, height] of viewports) {
      await page.setViewportSize({ width, height });
      const labels = await page.locator('.scene .mark, .railing-choice button, .scene-exit summary, .travel > button').evaluateAll(elements =>
        elements.map(el => {
          const { left, top, right, bottom } = el.getBoundingClientRect();
          return { name: el.textContent.trim(), left, top, right, bottom };
        }));
      const where = zone + '/' + spot + (distant ? ' distant' : '') + ' ' + width + 'x' + height;
      for (const [index, a] of labels.entries()) {
        if (a.left < 0 || a.top < 0 || a.right > width || a.bottom > height) issues.push(where + ' outside: ' + a.name);
        for (const b of labels.slice(index + 1)) {
          if (Math.max(a.left, b.left) < Math.min(a.right, b.right) &&
              Math.max(a.top, b.top) < Math.min(a.bottom, b.bottom)) issues.push(where + ' overlap: ' + a.name + ' / ' + b.name);
        }
      }
    }
  }

  for (const [zone, compartment] of Object.entries(zones)) {
    for (const [spot, view] of Object.entries(compartment.spots)) {
      const state = at(zone, spot);
      await load(state);
      await measure(zone, spot, false);
      if (spot === '301' || spot === 'corridor') await shot(spot + '-labels-after');
      if (view.distantView) {
        await load(state, true);
        await measure(zone, spot, true);
      }
    }
  }
  expect(issues).toEqual([]);

  await load(at('crew-hall', 'door'));
  await page.locator('.scene-exit summary').click();
  await expect(page.locator('[data-travel=vehicle]')).toContainText('05:00 개방');
  await shot('vehicle-entry-after');

  const seen = new Set();
  async function inspect(object, state, count = 1) {
    const sim = loadSimulation(JSON.stringify(state), new ScriptedBrain());
    const expected = (await sim.command({ type: 'inspect', id: object.id })).filter(event => event.type === 'inspection');
    expect(expected).toHaveLength(count);
    await load(state);
    const opener = page.locator('[data-object="' + object.id + '"]');
    await opener.click();
    for (const [index, event] of expected.entries()) {
      if (index) await click('다음 발견물');
      const panel = page.locator('.panel.record');
      await expect(panel).toHaveAttribute('data-device', event.id);
      await expect(panel.locator('blockquote')).toHaveText(event.text);
      const compartment = zones[object.zone];
      const variant = event.id === 'box' && JSON.parse(sim.save()).truckOpened ? 'openedBox' : event.id;
      const display = art.get(variant) ?? compartment.spots[object.spot].plate ?? compartment.plate;
      await expect(page.locator('.overlay')).toHaveCSS('--location', 'url(' + display + ')');
      if (event.id === 'box') {
        if (variant === 'openedBox') await shot('toolbox-opened-after');
        if (expected.length === 2) await shot('toolbox-after');
      }
      seen.add(event.id);
    }
    await expect(page.getByRole('button', { name: '다음 발견물' })).toHaveCount(0);
    await back();
    await expect(object.id === 'cutPadlock' ? page.locator('[data-object=box]') : opener).toBeFocused();
  }

  for (const object of objects) {
    const state = at(object.zone, object.spot, object.zone === 'vehicle' ? 305 : 100);
    if (object.id === 'box') {
      await inspect(object, { ...state, pouch: 'recovered' });
      await inspect(object, { ...state, pouch: 'recovered', truckOpened: true });
      state.pouch = 'carried';
      state.held.kang = 'isolate';
      state.tracks.kang.push({ t: state.now, zone: 'vehicle', spot: 'truck' });
    } else if (object.id === 'cutPadlock') {
      state.pouch = 'overboard';
      state.proof = { manifest: ['manifest'], box: ['box'] };
      await load(state);
      await measure(object.zone, object.spot, false);
      expect(issues).toEqual([]);
    } else if (object.id === 'C-2') {
      await inspect(object, { ...state, pouch: 'overboard' });
      await inspect(object, { ...state, pouch: 'overboard', disturbed: true });
    }
    await inspect(object, state, object.id === 'box' ? 2 : 1);
  }
  expect(seen).toEqual(new Set([...objects.map(object => object.id).filter(id => id !== 'cutPadlock'), 'pouch', 'disturbed']));

  const seo = at('lounge', 'lounge');
  seo.stageIndex.seo = 1;
  seo.tracks.seo.push({ t: seo.now, zone: 'lounge', spot: 'lounge' });
  await load(seo);
  await page.locator('[data-person=seo]').click();
  await click('현장에서 면담');
  await page.getByLabel('질문', { exact: true }).fill('00:15에 찍은 사진을 보여 주실 수 있습니까?');
  await click('질문 보내기', false);
  await expect(page.locator('.transcript')).toContainText('제 앞에 놓아 주십시오');
  await shot('seo-photo-after');
}
