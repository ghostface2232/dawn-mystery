import * as T from 'three';
import { loadDeck } from '../../render/painted/deck';
import { createInkRenderer, inkBatch, lightDeck, prepareDeck } from '../../render/ink';

export async function inkComparison(canvas: HTMLCanvasElement) {
  const renderer = createInkRenderer(canvas);
  const {scene: kit, meshes} = await loadDeck();
  const scene = new T.Scene();
  scene.add(kit);
  const materials = await prepareDeck(scene);
  lightDeck(scene,kit);
  const glass: T.Mesh[] = [];
  kit.traverse(object => {
    if (object instanceof T.Mesh && object.userData.glass) glass.push(object);
  });
  renderer.setGlass(glass,scene.environment!);
  inkBatch(meshes,kit,materials);
  renderer.captureReflections(scene,materials);
  renderer.resize(innerWidth,innerHeight);
  return {renderer,scene};
}