import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';
import assert from 'node:assert/strict';

const root = path.resolve(process.argv[2]);
const output = path.resolve(process.argv[3]);
process.chdir(os.tmpdir());
await fs.mkdir(output,{recursive:true});
const errors = [];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args:['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({viewport:{width:1600,height:1000}});
  page.on('pageerror', error => errors.push(String(error)));
  await page.route('**/*', async route => {
    const pathname = decodeURIComponent(new URL(route.request().url()).pathname);
    const file = path.resolve(root,'.'+pathname);
    if (!file.startsWith(root+path.sep)) return route.abort();
    try { await route.fulfill({path:file}); } catch { await route.abort(); }
  });
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  if(process.argv[4] === 'portable') {
    await page.unrouteAll();
    await page.route(/^https?:/,route => route.abort());
    await page.setViewportSize({width:800,height:500});
    await page.goto(pathToFileURL(root).href);
    await page.waitForSelector('html[data-ready="true"]');
    await page.locator('[data-mode="portrait"]').click();
    await page.locator('[data-mode="mood"]').click();
    assert.match(await page.locator('#dialogue p').innerText(),/어디서/);
    await page.locator('[data-mode="paint"]').click();
    await page.locator('[data-mode="ink"]').click();
    await page.waitForSelector('canvas:nth-of-type(2):not([hidden])',{timeout:90000});
  } else if(['evidence','controls'].includes(process.argv[4])) {
    const frames = [['hall',''],['left','lean=-1'],['half-left','lean=-.5'],['half-right','lean=.5'],['right','lean=1'],['gap','mode=gap'],['actor','mode=actor'],['portrait','mode=portrait']];
    for(const [name, query] of process.argv[4] === 'evidence' ? frames : []) {
      await page.goto('http://paint.invalid/painted.html?clean&'+query);
      await page.waitForSelector('html[data-ready="true"]');
      await page.waitForTimeout(1500);
      await page.screenshot({path:path.join(output,name+'.png')});
      if(name==='portrait'){
        await page.mouse.click(800,500);
        await page.screenshot({path:path.join(output,'guarded.png')});
      }
    }
    await page.goto('http://paint.invalid/painted.html');
    await page.waitForSelector('html[data-ready="true"]');
    await page.mouse.move(967,457);
    await page.waitForSelector('#hotspot:not([hidden])');
    assert.match(await page.locator('#hotspot').innerText(),/도어락/);
    await page.screenshot({path:path.join(output,'investigation.png')});
    await page.mouse.click(967,457);
    assert.match(await page.locator('output').innerText(),/경고등/);
    await page.locator('[data-mode="portrait"]').click();
    await page.waitForTimeout(1800);
    await page.screenshot({path:path.join(output,'dialogue.png')});
    await page.locator('[data-mode="mood"]').click();
    assert.match(await page.locator('#dialogue p').innerText(),/어디서/);
    await page.screenshot({path:path.join(output,'guarded-dialogue.png')});
    await page.locator('[data-mode="paint"]').click();
    await page.waitForTimeout(1400);
    await page.setViewportSize({width:800,height:500});
    await page.locator('[data-mode="ink"]').click();
    await page.waitForSelector('canvas:nth-of-type(2):not([hidden])',{timeout:90000});
    await page.locator('[data-mode="paint"]').click();
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(700);
    await page.keyboard.up('KeyW');
    await page.mouse.move(400,250);
    await page.mouse.down();
    await page.mouse.move(780,480,{steps:5});
    await page.mouse.up();
    await page.screenshot({path:path.join(output,'look-limit.png')});
  } else for (const view of (process.argv[4] ? [process.argv[4]] : ['hall','gap','offset','right','left','detail'])) {
    for (const guide of ['base','depth','normals','ids']) {
      await page.goto('http://paint.invalid/painted.html?view='+view+'&guide='+guide);
      await page.waitForSelector('html[data-ready="true"]',{timeout:90000});
      await fs.mkdir(output,{recursive:true});
      await page.screenshot({path:path.join(output,view+'-'+guide+'.png')});
    }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }