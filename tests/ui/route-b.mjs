import { chromium, expect } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { readFile, mkdir } from 'node:fs/promises';
import { dirname, extname, resolve, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../dist/', import.meta.url));
const pathChoice = process.argv[2] ?? 'B';
if (!['A', 'B', 'C'].includes(pathChoice)) throw Error('Choose a case route A, B, or C.');
const evidence = pathChoice === 'B' ? process.env.UI_EVIDENCE_DIR : undefined;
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
  page.setDefaultTimeout(6000);
  page.on('pageerror', (error) => errors.push(error.message));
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
  await page.goto('https://voyage.test/ui.html');
  await page.evaluate(() => document.fonts.ready);
  const shot = async (name) => {
    if (evidence) {
      await mkdir(evidence, { recursive: true });
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      await page.screenshot({ path: join(evidence, name + '.png') });
    }
  };
  const motion = async (selector, animationName, name) => {
    if (!evidence) return;
    const object = page.locator(selector).first();
    for (const fraction of [0, .35, .72, 1]) {
      await object.evaluate((element, { animationName, fraction }) => {
        const animation = element.getAnimations({ subtree: true }).find(item => item.animationName === animationName);
        if (animation) {
          animation.pause();
          animation.currentTime = Number(animation.effect.getTiming().duration) * fraction;
        }
      }, { animationName, fraction });
      await shot(name + '-' + Math.round(fraction * 100));
    }
  };
  const btn = (name, exact = true) => page.getByRole('button', { name, exact });
  const click = async (name, exact = true) => btn(name, exact).click();
  const back = () => page.locator('.panel header button').click();
  const move = async (...zones) => {
    for (const z of zones) await page.getByLabel('선내 이동').selectOption(z);
  };
  const ask = async (text) => {
    await page.getByLabel('질문', { exact: true }).fill(text);
    await click('질문 보내기', false);
  };
  await shot('title');
  await click('조작 안내');
  await shot('help');
  await back();
  await click('설정');
  await shot('settings');
  await back();
  await click('승선하기', false);
  await shot('prologue');
  await click('조사 시작', false);
  await click('메뉴', false);
  await shot('pause');
  await click('항해 저장');
  await click('기록 불러오기');
  if (pathChoice === 'B') {
    await click('갑판 배치도');
    await page.waitForTimeout(900);
    await shot('deck-plan');
    await back();
    await move('corridor', 'lounge/booth');
    await click('귀 기울이기');
    await page.mouse.move(960, 540);
    await shot('hud');
    await move('landing', 'dorm');
    await page.locator('[data-person="moon"]').click();
    await shot('person');
    await click('현장에서 면담');
    await ask('영상은 언제 찍었습니까?');
    await page.locator('.quote').first().click();
    await motion('.underlined', 'stroke', 'underline');
    await shot('interview-underlined');
    await ask('당시 상황을 말씀해 주세요.');
    await shot('interview');
    await click('단말 카메라');
    await shot('camera');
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
    await shot('footage');
    await click('촬영');
    await back();
    await back();
    await back();
    await back();
    await click('수사 수첩', false);
    await motion('.leaf', 'turn', 'page-turn');
    await click('연결 기록');
    await page.getByLabel('첫 번째 자료').selectOption({ index: 1 });
    await page.getByLabel('두 번째 자료').selectOption({ index: 1 });
    await click('자료 연결');
    await expect(page.locator('aside article')).toHaveCount(1);
    await page.waitForTimeout(800);
    await shot('notebook-links');
    await click('수사 수첩');
    await page.locator('.source-tag select').first().selectOption('physical');
    await page.waitForTimeout(800);
    await shot('notebook');
    await back();
    await move('landing', 'crew-hall', 'office');
    await page.locator('[data-object="manifest"]').click();
    await shot('manifest');
    await back();
    await click('감시 영상');
    await click('화면 기록', false);
    await shot('cctv');
    await back();
    await click('선내 방송');
    await page.getByLabel('방송 내용').fill('승객 여러분은 선내 안내에 따라 주십시오.');
    await click('송출', false);
    await shot('broadcast');
    await back();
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
    await back();
    await move('crew-hall', 'vehicle');
    await page.getByLabel('조사 위치').selectOption('truck');
    await page.locator('[data-object="box"]').click();
    await expect(page.locator('.panel.record')).toBeVisible();
    if (await btn('다음 발견물').count()) await click('다음 발견물');
    await shot('record');
    await click('단말 카메라');
    await click('촬영');
    await back();
    await back();
    await move('crew-hall', 'office');
  } else if (pathChoice === 'A') {
    await page.getByLabel('조사 위치').selectOption('table');
    await page.locator('[data-object="table"]').click();
    await click('단말 카메라');
    await click('촬영');
    await back();
    await back();
    await move('corridor', 'lounge');
    await page.locator('[data-person="seo"]').click();
    await click('현장에서 면담');
    await ask('00:15에 찍은 사진을 보여 주실 수 있습니까?');
    await expect(page.locator('.transcript')).toContainText('확인하신 자료');
    await shot('seo-photo-after');
    const table = page.getByLabel('자료 제시', { exact: true });
    await table.selectOption(await table.locator('option').filter({ hasText: '협탁 모서리' }).getAttribute('value'));
    await click('자료 제시');
    await ask('계약서 찍으셨습니까?');
    await expect(page.locator('.transcript')).toContainText('원본 사진');
    await click('단말 카메라');
    await click('촬영');
    await back();
    await back();
    await back();
    await move('landing', 'store');
    await page.locator('[data-person="jung"]').click();
    await click('현장에서 면담');
    await ask('계단참에서 누구를 봤습니까?');
    await expect(page.locator('.transcript')).toContainText('C구역');
    await back();
    await back();
    await move('landing');
    await page.locator('[data-object="lockerTrace"]').click();
    const trace = await page.locator('.record').innerText();
    const locker = trace.match(/[A-D]-[1-4]/u)?.[0];
    if (!locker) throw Error('Landing inspection gave no locker lead.');
    await back();
    await page.getByLabel('조사 위치').selectOption(locker);
    await page.locator('[data-object="' + locker + '"]').click();
    await click('단말 카메라');
    await click('촬영');
    await back();
    await back();
    await move('crew-hall', 'office');
  } else {
    await move('corridor', 'lounge', 'landing', 'crew-hall', 'office');
    await click('선내 방송');
    await page.getByLabel('방송 내용').fill('구명조끼 보관함을 점검합니다.');
    await click('송출', false);
    await back();
    await move('crew-hall', 'landing/rail-hide');
    await expect(page.locator('.carried')).toContainText('동행 중', { timeout: 45000 });
    await click('단말 카메라', false);
    await click('촬영');
    await back();
    await move('crew-hall', 'office');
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
      pathChoice === 'B' ? '공구함' : pathChoice === 'A' ? '계약서 사진 구석' : '꺼내는 장면',
    ],
  ]) {
    const field = page.locator('[data-field="' + key + '"]');
    await field.selectOption(
      await field.locator('option').filter({ hasText: text }).last().getAttribute('value'),
    );
  }
  await shot('report');
  if (pathChoice === 'B') {
    await back();
    await click('메뉴', false);
    await click('항해 저장');
    await click('조사 계속');
    await click('최종 사건 보고서');
  }
  await click('제출 전 검토');
  await click('해경에 인계');
  await expect(page.getByRole('heading', { name: '완전한 진상' })).toBeVisible();
  await shot('ending');
  await click('항해일지');
  await shot('voyage-log');
  if (pathChoice === 'B') {
    await back();
    for (const [field, value, ending] of [
      ['cause', 'fall', '남겨진 의혹'],
      ['culprit', 'lee', '잘못된 지목'],
    ]) {
      await click('처음 화면');
      await click('기록 불러오기');
      await click('최종 사건 보고서');
      await page.locator('[data-field="' + field + '"]').selectOption(value);
      await click('제출 전 검토');
      await click('해경에 인계');
      await expect(page.getByRole('heading', { name: ending })).toBeVisible();
      await shot('ending-' + field);
    }
    await click('처음 화면');
    await click('기록 불러오기');
    await click('사무장실 대기');
    for (let i = 0; i < 10 && (await page.getByLabel('대기 종료 시각').count()); i++) {
      await page.getByLabel('대기 종료 시각').selectOption({ label: '06:00' });
      await click('사무장실 대기');
    }
    await expect(page.getByRole('heading', { name: '입항 시간 초과' })).toBeVisible();
    await shot('ending-timeout');
    if (evidence) {
      await click('처음 화면');
      await click('기록 불러오기');
      await move('crew-hall', 'server');
      await page.locator('[data-object="log"]').click();
      await shot('patrol-terminal');
    }
  }
  expect(errors).toEqual([]);
  console.log('Route ' + pathChoice + ' reached the perfect ending.');
} finally {
  await browser.close();
}
