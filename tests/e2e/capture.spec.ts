import { test,expect } from '@playwright/test';
import { PNG } from 'pngjs';
import { mkdir,writeFile,readFile } from 'node:fs/promises';
import { join, resolve, sep, extname } from 'node:path';
test('capture cabin 301 and ferry interiors',async({page},info)=>{
  test.slow();
  const root = resolve('dist');
  const origin = 'https://ferry.test/sample3d.html';
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const file = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (url.origin !== 'https://ferry.test' || !file.startsWith(root + sep)) return route.abort();
    const types: Record<string, string> = {
      '.html': 'text/html', '.js': 'application/javascript', '.glb': 'model/gltf-binary',
      '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp',
    };
    await route.fulfill({ body: await readFile(file), contentType: types[extname(file)] });
  });
  const dir=process.env.CAPTURE_DIR??info.outputDir;
  await mkdir(dir,{recursive:true});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  for(const shot of ['ref01','reverse','window','gap','cabin','ref01&ink=0']){
    await page.goto(origin+'?shot='+shot);
    await expect(page.locator('html')).toHaveAttribute('data-ready','true',{timeout:30000});
    const name=shot.includes('&')?'ref01-pbr':shot+'-after';
    const capture=await page.screenshot({path:join(dir,name+'.png')});
    if(shot.includes('&'))continue;
    if(shot==='ref01'){
      const a=PNG.sync.read(await readFile('references/01-cabin-301.png'));
      const b=PNG.sync.read(capture);
      expect([a.width,a.height]).toEqual([b.width,b.height]);
      const pair=new PNG({width:b.width*2,height:b.height});
      PNG.bitblt(a,pair,0,0,b.width,b.height,0,0);
      PNG.bitblt(b,pair,0,0,b.width,b.height,b.width,0);
      await writeFile(join(dir,'ref01-comparison.png'),PNG.sync.write(pair));
    }
    const {data}=PNG.sync.read(capture);
    let accent=0, unexpected=0;
    for(let i=0;i<data.length;i+=4){
      const [r,g,b]=[data[i]!,data[i+1]!,data[i+2]!];
      if(r===g && g===b)continue;
      const allowed=r>220 && b>g && b<50;
      if(allowed)accent++;else unexpected++;
    }
    if(shot==='ref01')expect(accent).toBeGreaterThan(20);
    expect(unexpected).toBe(0);
  }
  await page.addInitScript(()=>{
    document.addEventListener('focuschange',e=>{
      const detail=(e as CustomEvent).detail;
      document.documentElement.dataset.focus=detail?.id??'';
    },true);
  });
  await page.goto(origin);
  await expect(page.locator('html')).toHaveAttribute('data-focus','cabin301');
  await page.locator('canvas').click();
  await expect.poll(()=>page.evaluate(()=>Boolean(document.pointerLockElement))).toBe(true);
  await page.keyboard.down('e');
  await expect(page.locator('html')).toHaveAttribute('data-focus','');
  await page.keyboard.up('e');
  await expect(page.locator('html')).toHaveAttribute('data-focus','cabin301');
  await page.keyboard.down('w');
  const frames=await page.evaluate(()=>new Promise<string[]>(resolve=>{
    const captures:string[]=[];
    const canvas=document.querySelector('canvas')!;
    function step(){
      document.dispatchEvent(new MouseEvent('mousemove',{movementX:-6,movementY:0,bubbles:true}));
      // Run immediately after the scene's draw, before the drawing buffer
      // is presented and discarded. No frames are skipped between samples.
      captures.push(canvas.toDataURL('image/png').split(',')[1]!);
      if(captures.length===6)resolve(captures);else requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }));
  await page.keyboard.up('w');
  expect(new Set(frames).size).toBe(6);
  const strip=new PNG({width:1584*3,height:990*2});
  frames.forEach((frame,i)=>{
    const image=PNG.sync.read(Buffer.from(frame,'base64'));
    PNG.bitblt(image,strip,0,0,image.width,image.height,(i%3)*image.width,Math.floor(i/3)*image.height);
  });
  await writeFile(join(dir,'walk-turn-six.png'),PNG.sync.write(strip));
  if(process.env.FRAME_TIMING==='1'){
    await page.setViewportSize({width:1920,height:1080});
    await page.goto(origin);
    await expect(page.locator('html')).toHaveAttribute('data-ready','true');
    const timing=await page.evaluate(async()=>{
      const gl=document.querySelector('canvas')!.getContext('webgl2')!;
      const original=window.requestAnimationFrame.bind(window);
      const samples:number[]=[];
      return new Promise<{medianMs:number;p95Ms:number}>(resolve=>{
        // Time the normal simulation/render callback through GPU completion,
        // excluding the browser's wait for the next display refresh.
        window.requestAnimationFrame=callback=>original(stamp=>{
          const begin=performance.now();
          callback(stamp);
          gl.finish();
          samples.push(performance.now()-begin);
          if(samples.length===150){
            window.requestAnimationFrame=original;
            const sorted=samples.slice(30).sort((a,b)=>a-b);
            resolve({medianMs:sorted[60]!,p95Ms:sorted[114]!});
          }
        });
      });
    });
    console.log('1920x1080 CPU + GPU frame time',timing);
    expect(timing.p95Ms).toBeLessThan(8);
  }
  expect(errors).toEqual([]);
});
