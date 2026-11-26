import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'tests/e2e',workers:1,
  use:{headless:true, viewport:{width:1584,height:990},launchOptions:{executablePath:process.env.CHROMIUM_PATH,args:['--enable-webgl','--use-angle=d3d11']}}
});
