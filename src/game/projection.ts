import { Scene, WebGLRenderer } from 'three';
import { pose, loadDeck } from '../render/painted/deck';
import { projectedDeck } from '../render/painted/projection';

let painting: ReturnType<typeof projectedDeck> | undefined;
let renderer: WebGLRenderer | undefined;
export async function project(slot: HTMLElement, gap: boolean) {
  painting ??= loadDeck().then(deck => projectedDeck(deck.meshes));
  const deck = await painting;
  if (!slot.isConnected) return;
  renderer ??= new WebGLRenderer({ antialias: true });
  const canvas = renderer.domElement;
  slot.append(canvas);
  const scene = new Scene();
  scene.add(deck.batch);
  const camera = pose(gap, false);
  const base = camera.clone();
  let lean = 0;
  let yaw = 0;
  let pitch = 0;
  let keyLean = 0;
  camera.aspect = slot.clientWidth / slot.clientHeight;
  camera.updateProjectionMatrix();
  function key(event: KeyboardEvent) {
    if (event.code === 'KeyA' || event.code === 'KeyD') {
      keyLean = event.type === 'keydown' ? (event.code === 'KeyA' ? -.28 : .28) : 0;
    }
  }
  function look(event: PointerEvent) {
    lean = (event.clientX / innerWidth - .5) * .16;
    if (event.buttons === 1) {
      yaw = Math.max(-.22, Math.min(.22, yaw - event.movementX * .001));
      pitch = Math.max(-.12, Math.min(.12, pitch - event.movementY * .001));
    }
  }
  window.addEventListener('pointermove', look);
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', key);
  function draw(now: number) {
    if (!slot.isConnected) {
      window.removeEventListener('pointermove', look);
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
      return;
    }
    if (canvas.width !== slot.clientWidth || canvas.height !== slot.clientHeight) {
      renderer!.setSize(slot.clientWidth, slot.clientHeight, false);
      camera.aspect = slot.clientWidth / slot.clientHeight;
      camera.updateProjectionMatrix();
    }
    camera.position.copy(base.position);
    camera.quaternion.copy(base.quaternion);
    const lateral = lean + keyLean;
    camera.translateX(gap ? lateral * .04 : lateral);
    camera.rotateY(yaw * (gap ? .25 : 1));
    camera.rotateX(pitch * (gap ? .25 : 1));
    deck.uniforms.lateral.value = lateral / .4;
    deck.uniforms.peek.value = Number(gap);
    deck.uniforms.blink.value = .5 + .5 * Math.cos(now * .004);
    renderer!.render(scene, camera);
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
