import { DefaultLoadingManager } from 'three';

declare global {
  interface Window {
    paintedAssetURL?: (path: string) => string;
  }
}

if (window.paintedAssetURL) DefaultLoadingManager.setURLModifier(window.paintedAssetURL);
if (new URLSearchParams(location.search).has('guide')) {
  await import('./guides');
} else {
  await import('./viewer');
}