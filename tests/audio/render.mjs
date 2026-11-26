// node tests/audio/render.mjs <built page directory> <evidence directory>
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { chromium } from '@playwright/test';

const root = resolve(process.argv[2]);
const evidence = resolve(process.argv[3]);
const diagnostics = join(evidence, 'work', 'measurements');
await mkdir(diagnostics, { recursive: true });
const expected = chromium.executablePath();
const cache = dirname(dirname(dirname(expected)));
const installed = existsSync(expected) ? expected : readdirSync(cache)
  .filter(folder => /^chromium-\d+$/.test(folder)).reverse()
  .map(folder => join(cache, folder, 'chrome-win64', 'chrome.exe')).find(existsSync);
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || installed });
const measurements = {};
const failures = [];
function check(condition, message) { if (!condition) failures.push(message); }

function measure(wav, name) {
  const frames = (wav.length - 44) / 4;
  const signal = new Float64Array(frames);
  const totals = [0, 0];
  let power = 0;
  for (let i = 0; i < frames; i++) {
    for (let channel = 0; channel < 2; channel++) {
      const value = wav.readInt16LE(44 + 4 * i + channel * 2) / 32768;
      totals[channel] += value;
      signal[i] += value * 0.5;
      power += value * value;
    }
  }
  const dc = Math.max(...totals.map(total => Math.abs(total / frames)));
  const rmsDb = 10 * Math.log10(power / (frames * 2));
  const result = { dc, rmsDb };
  if (name.startsWith('voice-')) {
    // Magnitude-weighted centroid across windowed frames spanning complete syllables.
    let weight = 0;
    let weightedFrequency = 0;
    const size = 256;
    for (let bin = 1; bin < size / 2; bin++) {
      const real = [];
      const imaginary = [];
      for (let i = 0; i < size; i++) {
        const hann = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (size - 1));
        const angle = 2 * Math.PI * i * bin / size;
        real.push(hann * Math.cos(angle));
        imaginary.push(hann * Math.sin(angle));
      }
      for (let start = 7200; start < 104000; start += 863) {
        let x = 0;
        let y = 0;
        for (let i = 0; i < size; i++) {
          x += signal[start + i] * real[i];
          y += signal[start + i] * imaginary[i];
        }
        const magnitude = Math.hypot(x, y);
        weight += magnitude;
        weightedFrequency += magnitude * bin * 24000 / size;
      }
    }
    result.centroidHz = weightedFrequency / weight;
  }
  if (name === 'variation-stern') {
    const half = frames / 2;
    let difference = 0;
    for (let i = 0; i < half; i++) difference += (signal[i] - signal[i + half]) ** 2;
    result.minuteDifferenceRms = Math.sqrt(difference / half);
    check(result.minuteDifferenceRms > 0.008, 'Identical sea periods');
  }
  if (name === 'boundary-check') {
    let maximum = 0;
    for (const time of [0.2, 0.8, 1.6, 1.613]) {
      for (let i = Math.floor((time - 0.001) * 24000); i < (time + 0.015) * 24000; i++) {
        maximum = Math.max(maximum, Math.abs(signal[i] - signal[i - 1]));
      }
    }
    result.boundaryMaxDelta = maximum;
    check(maximum < 0.06, 'Abrupt speaker transition ' + maximum);
    check(Math.max(...signal.subarray(40000, 45000).map(Math.abs)) < 0.0001, 'Speaker did not stop');
  }
  if (name === 'bulkhead-check') {
    // Cover onset, the interrupted first fade, and disposal of outgoing sources.
    let maximum = 0;
    for (const time of [0.1, 1.7, 1.96, 2.91, 3.17]) {
      for (let i = Math.floor(time * 24000); i < (time + 0.03) * 24000; i++) {
        for (let channel = 0; channel < 2; channel++) {
          const offset = 44 + 4 * i + 2 * channel;
          maximum = Math.max(maximum, Math.abs(wav.readInt16LE(offset) - wav.readInt16LE(offset - 4)) / 32768);
        }
      }
    }
    result.boundaryMaxDelta = maximum;
    check(maximum < 0.03, 'Abrupt bulkhead transition ' + maximum);
  }
  return result;
}

try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 960 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const file = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (url.hostname !== 'audio.test' || !file.startsWith(root + sep)) return route.abort();
    await route.fulfill({ body: await readFile(file), contentType: {
      '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.ogg': 'audio/ogg',
    }[extname(file)] });
  });
  await page.goto('https://audio.test/audio.html');
  await page.getByRole('button', { name: 'Power up' }).click();
  await page.getByText('Monitoring', { exact: true }).waitFor();
  await page.getByLabel('Compartment').selectOption('lounge');
  await page.getByLabel('Listening position').selectOption('booth');
  await page.getByRole('button', { name: 'jung', exact: true }).click();
  await page.getByRole('button', { name: 'Noticed · silence', exact: true }).click();
  await page.screenshot({ path: join(evidence, 'sound-desk.png'), fullPage: true });
  await page.getByRole('button', { name: 'Stop desk' }).click();
  for (const name of await page.evaluate(() => window.ferryAudition.clips)) {
    const rendered = await page.evaluate(id => window.ferryAudition.renderClip(id), name);
    const wav = Buffer.from(rendered.base64, 'base64');
    const diagnostic = ['variation-stern', 'boundary-check', 'bulkhead-check', 'headroom-check', 'bus-music'].includes(name);
    await writeFile(join(diagnostic ? diagnostics : evidence, name + '.wav'), wav);
    const result = { ...measure(wav, name), peak: rendered.peak };
    measurements[name] = result;
    check(result.peak < 0.99 && result.peak > 0.001, name + ' peak ' + result.peak);
    check(result.dc < 0.0005, name + ' DC ' + result.dc);
  }
  for (const voice of ['jung', 'seo', 'lee', 'kang', 'yoon', 'moon']) {
    const [high, middle, low] = [1, 0.5, 0.15].map(c => measurements['voice-' + voice + '-' + c].centroidHz);
    check(low < middle && middle < high, voice + ' clarity centroid');
  }
  // Whole-clip RMS targets include pauses between events, in stereo dBFS.
  for (const [name, floor, ceiling] of [
    ['bed-corridor', -40, -24], ['voice-jung-1', -45, -18], ['301-door', -48, -20],
    ['notebook', -53, -23], ['bus-music', -55, -36],
  ]) {
    const value = measurements[name].rmsDb;
    check(value >= floor && value <= ceiling, name + ' RMS ' + value);
  }
  check(measurements['bus-music'].rmsDb < measurements['bed-corridor'].rmsDb - 5, 'Score masks ship');
  await writeFile(join(diagnostics, 'results.json'), JSON.stringify({ measurements, failures, errors }, null, 2));
  assert.deepEqual([...failures, ...errors], []);
  console.log(Object.keys(measurements).length + ' stereo renders passed.');
} finally {
  await browser.close();
}
