import { chromium, expect } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { readFile, mkdir } from 'node:fs/promises';
import { dirname, extname, resolve, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../dist/', import.meta.url));
const pathChoice = process.argv[2] ?? 'B';
if (!['B', 'C', 'timeout', 'manifest'].includes(pathChoice)) throw Error('Choose B, C, timeout, or manifest.');
const evidence = process.env.GAME_EVIDENCE_DIR;
const expected = chromium.executablePath(),
  cache = dirname(dirname(dirname(expected)));
const installed = existsSync(expected)
  ? expected
  : existsSync(cache)
    ? readdirSync(cache)
        .filter((x) => /^chromium-\d+$/.test(x))
        .reverse()
        .map((x) => join(cache, x, 'chrome-win64', 'chrome.exe'))
        .find(existsSync)
    : undefined;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || installed,
  headless: true,
});
try {
  const [width, height] = (process.env.UI_VIEWPORT ?? '1920x1080').split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height }, locale: 'ko-KR' });
  const errors = [];
  const api = [];
  page.setDefaultTimeout(6000);
  page.on('pageerror', (error) => errors.push(error.message));
  if (pathChoice === 'C') {
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('request', request => {
      if (new URL(request.url()).pathname.startsWith('/api/llm/')) api.push(request.url().split('/').at(-1));
    });
  }
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url()),
      path = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (url.hostname !== 'voyage.test' || !path.startsWith(resolve(root) + sep))
      return route.abort();
    try {
      await route.fulfill({
        body: await readFile(path),
        contentType: {
          '.html': 'text/html; charset=utf-8',
          '.css': 'text/css',
          '.js': 'application/javascript',
          '.woff2': 'font/woff2',
          '.png': 'image/png',
          '.webp': 'image/webp',
          '.ttf': 'font/ttf',
        }[extname(path)],
      });
    } catch {
      await route.fulfill({ status: 404 });
    }
  });
  let mockedReply = false;
  if (pathChoice === 'B') {
    await page.route('**/api/llm/status', route => route.fulfill({
      json: { mode: 'llm', provider: 'fixture', model: 'harbor' },
    }));
    await page.route('**/api/llm/complete', route => {
      const request = route.request().postDataJSON();
      if (mockedReply || request.kind !== 'interrogation') return route.fulfill({ status: 503 });
      mockedReply = true;
      const packets = [
        { type: 'delta', text: '{"speech":"카메라를 ' },
        { type: 'delta', text: '들고 있었어요.","poseState":"neutral","revealedFactIds":[],"detectedProbeIds":[]}' },
        { type: 'done' },
      ];
      return route.fulfill({
        contentType: 'application/x-ndjson',
        body: packets.map(packet => JSON.stringify(packet)).join('\n') + '\n',
      });
    });
  } else {
    // A static host serves the application shell on unknown GET paths.
    await page.route('**/api/llm/status', route => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Static host</title>',
    }));
  }
  if (pathChoice === 'B') await page.clock.install();
  await page.goto('https://voyage.test/index.html');
  await page.evaluate(() => document.fonts.ready);
  const shot = async (name) => {
    if (evidence) {
      await mkdir(evidence, { recursive: true });
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      await page.screenshot({ path: join(evidence, name + '.png'), animations: 'disabled' });
    }
  };
  const btn = (name, exact = true) => page.getByRole('button', { name, exact });
  const click = async (name, exact = true) => btn(name, exact).click();
  const back = () => page.locator('.panel header button').click();
  const focusBack = async (opener, close = () => page.keyboard.press('Escape')) => {
    await close();
    await expect(opener).toBeFocused();
  };
  const move = async (...zones) => {
    for (const zone of zones) {
      await page.locator('.travel summary').click();
      await page.locator('[data-travel="' + zone + '"]').click();
      await expect(page.locator('.overlay')).toHaveAttribute('data-zone', zone.split('/')[0]);
      const menu = page.locator('.travel details[open] summary');
      if (await menu.count()) await menu.click();
    }
  };
  const ask = async (text) => {
    await page.getByLabel('질문', { exact: true }).fill(text);
    await click('질문 보내기', false);
  };
  if (pathChoice === 'B') {
    await shot('title');
    await click('설정');
    await expect(page.locator('.settings strong')).toHaveText('실시간 응답 · harbor');
    await focusBack(btn('설정'), back);
    await click('조작 안내');
    await focusBack(btn('조작 안내'));
    await click('승선하기', false);
    await focusBack(btn('승선하기', false));
  }
  await click('승선하기', false);
  await click('조사 시작', false);
  if (pathChoice === 'manifest') {
    await import('../../server/resolve-typescript.mjs');
    const { checkManifest } = await import('./manifest.mjs');
    await checkManifest({ page, back, click, shot });
  } else if (pathChoice === 'timeout') {
    const chart = JSON.parse(await readFile(new URL('../../src/content/scenes/ship.json', import.meta.url), 'utf8'));
    for (const id of Object.keys(chart.zones).filter(id => !['301', 'vehicle', 'office'].includes(id)).concat('office')) {
      await click('갑판 배치도');
      const rooms = page.locator('.deck-strip button');
      const ids = ['301', '302', '303', '304', 'corridor', 'lounge', 'port', 'starboard', 'stern', 'stairs',
        'landing', 'store', 'karaoke', 'dorm', 'passage-port', 'passage-starboard', 'crew-cabins', 'crew-lounge',
        'crew-hall', 'back-stair', 'office', 'server', 'vehicle'];
      await rooms.nth(ids.indexOf(id)).click();
      await expect(page.locator('.overlay')).toHaveAttribute('data-zone', id);
      if (id === 'store') {
        await expect(page.locator('.figure').first()).toBeVisible();
        await shot('store');
      }
    }
    await click('사무장실 대기');
    for (let i = 0; i < 20 && await page.locator('.wait select').count(); i++) {
      await page.locator('.wait select').selectOption({ label: '06:00' });
      await click('사무장실 대기');
    }
    await expect(page.getByRole('heading', { name: '입항 시간 초과' })).toBeVisible();
    await shot('ending-timeout');
    expect(errors).toEqual([]);

  } else {
    if (pathChoice === 'B') {
      await click('갑판 배치도');
      await shot('deck-plan');
      await expect(page.locator('.deck-drawing [data-place]')).toHaveCount(23);
      await expect(page.locator('[data-place-key=vehicle]')).toContainText('05:00 개방');
      await page.keyboard.press('Tab');
      await focusBack(btn('갑판 배치도'));
      await shot('map-focus-after');
      await click('수사 수첩', false);
      await expect(page.locator('.book-tabs')).toContainText('사무장실에서 제출');
      await shot('notebook-report-location-after');
      await focusBack(btn('수사 수첩', false), back);
      await click('단말 카메라', false);
      await focusBack(btn('단말 카메라', false), back);
      await move('corridor');
      await shot('corridor');
      await page.locator('[data-spot="301-gap"]').click();
      await page.locator('.projection canvas').waitFor({ timeout: 30000 });
      await shot('door-gap');
      await move('lounge/booth');
      await expect(page.locator('.subtitle')).toBeVisible();
      await shot('lounge-overheard');
      await click('그늘 안쪽으로 물러서기');
      // Observe the next low-clarity turn before its subtitle expires.
      const subtitles = page.locator('.subtitle');
      for (let tick = 0; tick < 24; tick++) {
        if ((await subtitles.allTextContents()).some(text => text.includes('…'))) break;
        await page.clock.runFor(1000);
      }
      await expect(subtitles).toContainText('…');
      await page.locator('[data-spot=lounge]').click();
      await expect(page.locator('.subtitle')).toHaveCount(0);
      await move('landing', 'dorm');
      await shot('dorm');
      await page.locator('[data-person="moon"]').click();
      await shot('person');
      await click('현장에서 면담');
      await ask('영상은 언제 찍었습니까?');
      await expect(page.locator('.transcript')).toContainText('카메라를 들고 있었어요.');
      await page.locator('.quote').first().click();
      await shot('interview-underlined');
      await ask('당시 상황을 말씀해 주세요.');
      await shot('interview');
      await click('단말 카메라');
      await shot('camera');
      await page.locator('.finder canvas[data-ready=true]').waitFor();
      await click('촬영');
      await back();
      const present = page.getByLabel('자료 제시', { exact: true });
      const edited = await present
        .locator('option')
        .filter({ hasText: '편집 영상' })
        .getAttribute('value');
      await present.selectOption(edited);
      await click('자료 제시');
      await click('촬영 경위에 대한 비밀 보장');
      await ask('원본');
      await click('단말 카메라');
      await click('광각 영상 재생');
      await page.locator('.finder canvas[data-ready=true]').waitFor();
      await shot('footage');
      await page.locator('.finder canvas[data-ready=true]').waitFor();
      await click('촬영');
      await focusBack(btn('광각 영상 재생'), back);
      await focusBack(btn('단말 카메라'), back);
      await focusBack(btn('현장에서 면담'), back);
      await focusBack(page.locator('[data-person=moon]'), back);
      await click('수사 수첩', false);
      await click('연결 기록');
      await page.getByLabel('첫 번째 자료').selectOption({ index: 1 });
      await page.getByLabel('두 번째 자료').selectOption({ index: 1 });
      await click('자료 연결');
      await expect(page.locator('aside article')).toHaveCount(1);
      await click('수사 수첩');
      await page.locator('.source-tag select').first().selectOption('physical');
      await shot('notebook');
      await back();
      await move('landing', 'crew-hall', 'office');
      await page.locator('[data-object="manifest"]').click();
      await shot('manifest');
      await focusBack(page.locator('[data-object=manifest]'), back);
      await click('감시 영상');
      await page.locator('.feed').nth(2).click();
      const slider = page.locator('.terminal input[type=range]').first();
      await slider.focus();
      await slider.press('Home');
      for (let minute = -70; minute < 36; minute++) await slider.press('ArrowRight');
      await click('화면 기록', false);
      await expect(page.locator('.feed').nth(2)).toContainText('00:36');
      await page.locator('.feed').nth(2).locator('canvas[data-ready=true]').waitFor();
      await shot('cctv');
      await focusBack(page.locator('[data-station=cctv]'), back);
      await click('선내 방송');
      await page.getByLabel('방송 내용').fill('승객 여러분은 선내 안내에 따라 주십시오.');
      await click('송출', false);
      await shot('broadcast');
      await focusBack(page.locator('[data-station=broadcast]'), back);
      await click('사무장실 대기');
      await shot('wait');
      for (let i = 0; i < 25; i++) {
        const choices = await page.getByLabel('대기 종료 시각').locator('option').allTextContents();
        const choice = choices.find((x) => x >= '05:00');
        if (!choice) throw Error('Missing waiting target');
        await page.getByLabel('대기 종료 시각').selectOption({ label: choice });
        await click('사무장실 대기');
        if ((await page.locator('.clock strong').innerText()) >= '05:00') break;
      }
      await focusBack(page.locator('[data-station=wait]'), back);
      await move('crew-hall', 'vehicle');
      await page.locator('[data-spot=truck]').click();
      await page.locator('[data-object="box"]').click();
      await expect(page.locator('.panel.record')).toBeVisible();
      if (await btn('다음 발견물').count()) await click('다음 발견물');
      await expect(page.locator('.panel.record')).toHaveAttribute('data-device', 'box');
      await shot('record');
      await click('단말 카메라');
      await page.locator('.finder canvas[data-ready=true]').waitFor();
      await click('촬영');
      await back();
      await back();
      await move('crew-hall', 'office');
      await click('수사 수첩', false);
      const reportTab = page.locator('.book-tabs').getByRole('button', { name: /최종 사건 보고서/ });
      await reportTab.click();
      await focusBack(reportTab, back);
      await focusBack(btn('수사 수첩', false), back);
    } else {
      expect(api).toEqual(['status']);
      await click('메뉴', false);
      await click('설정');
      await expect(page.locator('.settings strong')).toContainText('고정 각본');
      await focusBack(btn('설정'), back);
      await focusBack(btn('메뉴', false), back);
      expect(api).toEqual(['status', 'status']);
      await move('corridor', 'lounge', 'landing', 'crew-hall', 'office');
      await click('선내 방송');
      await page.getByLabel('방송 내용').fill('구명조끼 보관함을 점검합니다.');
      await click('송출', false);
      await back();
      await move('crew-hall');
      await page.locator('.travel summary').click();
      await click('위층 난간 뒤', false);
      await expect(page.getByText('난간에 몸을 숨겼다. 여기서는 C-2 보관함이 보인다.')).toBeVisible();
      await expect(page.locator('.carried')).toContainText('동행 중', { timeout: 45000 });
      await shot('landing-caught');
      await shot('railing-close-after');
      await click('보관함 시야를 포기하고 뒤로 물러서서 듣기');
      await expect(page.getByText('여기서는 보관함이 보이지 않는다. 소리만 들린다.')).toBeVisible();
      await expect(page.locator('[data-spot=C-2]')).toHaveCount(0);
      await shot('railing-distant-after');
      await click('난간으로 돌아가 C-2 지켜보기');
      await click('단말 카메라', false);
      await page.locator('.finder canvas[data-ready=true]').waitFor();
      await click('촬영');
      await back();
      await move('crew-hall', 'office');
      expect(api).toEqual(['status', 'status']);
    }
    await click('최종 사건 보고서');
    for (const [key, value] of Object.entries({
      victim: 'baek',
      time: 'window',
      place: '301',
      cause: 'impact',
      culprit: 'kang',
      removed: 'both',
      staging: 'drunk',
      motive: 'threat',
      'conduct.jung': 'account-0',
      'conduct.seo': 'account-1',
      'conduct.moon': 'account-2',
      'conduct.lee': 'account-3',
      'conduct.yoon': 'account-4',
      'conduct.kang': 'account-5',
    }))
      await page.locator('[data-field="' + key + '"]').selectOption(value);
    for (const [key, text] of [
      ['evidence1', pathChoice === 'B' ? '광각 원본' : '가죽 모서리'],
      [
        'evidence2',
        pathChoice === 'B' ? '공구함' : '꺼내는 장면',
      ],
    ]) {
      const field = page.locator('[data-field="' + key + '"]');
      await field.selectOption(
        await field.locator('option').filter({ hasText: text }).last().getAttribute('value'),
      );
    }
    if (pathChoice === 'B') await shot('report');
    if (pathChoice === 'B') {
      await focusBack(page.locator('[data-station=report]'), back);
      await click('메뉴', false);
      await click('항해 저장');
      await click('기록 불러오기');
      await click('최종 사건 보고서');
    }
    await click('제출 전 검토');
    await click('해경에 인계');
    await expect(page.getByRole('heading', { name: '완전한 진상' })).toBeVisible();
    await shot('ending-' + pathChoice);
    await click('항해일지');
    if (pathChoice === 'B') await shot('voyage-log');
    await focusBack(btn('항해일지'), back);
    if (pathChoice === 'B') {
      for (const [id, reason] of [['yoon', '윤세라를 해경에 인계했다. 라운지'], ['lee', '이준을 해경에 인계했다. 구형 카메라']]) {
        await click('처음 화면');
        await click('기록 불러오기');
        await click('최종 사건 보고서');
        await page.locator('[data-field=culprit]').selectOption(id);
        await click('제출 전 검토');
        await click('해경에 인계');
        await expect(page.locator('.ending blockquote')).toContainText(reason);
        await shot('wrong-' + id + '-after');
      }
    }
    expect(errors).toEqual([]);
  }
} finally {
  await browser.close();
}
