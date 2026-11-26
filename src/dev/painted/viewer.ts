import { hotspots } from './hotspots';
import * as T from 'three';
import { loadDeck, pose } from '../../render/painted/deck';
import { projectedDeck } from '../../render/painted/projection';
import { createPerson } from '../../render/painted/person';
import { inkComparison } from './ink';

const params = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!;
const renderer = new T.WebGLRenderer({canvas,antialias:true});
const {scene: source, meshes} = await loadDeck();
const [painting, person] = await Promise.all([projectedDeck(meshes),createPerson()]);
const scene = new T.Scene();
scene.add(painting.batch,person.body,person.shadow);
const home = pose(false,false);
const gap = pose(true,false);
const camera = home.clone();
const focus = hotspots(camera);
const dialogue = document.querySelector<HTMLElement>('#dialogue')!;
const line = dialogue.querySelector('p')!;
const actorView = home.clone();
actorView.lookAt(-.88,1.0,-2.82);
const portrait = actorView.clone();
portrait.position.set(-.81,1.54,-2.13);
portrait.lookAt(-.88,1.48,-2.82);
portrait.fov=46;
const inkCanvas = document.createElement('canvas');
canvas.after(inkCanvas);
inkCanvas.hidden = true;
let ink: Awaited<ReturnType<typeof inkComparison>> | undefined;
let loading: Promise<void> | undefined;
let mode = 'paint';
let guarded = false;
const buttons = document.querySelectorAll<HTMLButtonElement>('button[data-mode]');
const note = document.querySelector('output')!;
function select(value:string) {
  if (value === 'mood') {
    guarded = !guarded;
    line.textContent = guarded ? '“그 얘기는 어디서 들으셨어요?”' : '“배에서는 소문이 빨라요.”';
    return;
  }
  const sameView = [mode,value].every(entry => entry === 'paint' || entry === 'ink');
  mode = value;
  if (!sameView) look.set(0,0);
  note.textContent = '';
  focus.clear();
  dialogue.hidden = mode !== 'portrait';
  document.body.classList.toggle('interview',mode === 'portrait');
  line.textContent = '“배에서는 소문이 빨라요.”';
  guarded = false;
  for (const button of buttons) {
    button.setAttribute('aria-pressed',String(button.dataset.mode === mode));
    if (button.dataset.mode === 'mood') button.hidden = mode !== 'portrait';
  }
  if (mode === 'ink' && !loading) {
    loading = inkComparison(inkCanvas).then(result => { ink = result; resize(); });
  }
}
for (const button of buttons) button.onclick = () => select(button.dataset.mode!);
const keys = new Set<string>();
const look = new T.Vector2();
const lean = new T.Vector2();
const target = new T.Vector3();
const rot = new T.Euler(0,0,0,'YXZ');
const orientation = new T.Quaternion();
const side = new T.Vector3(1,0,0).applyQuaternion(home.quaternion);
const forward = new T.Vector3(0,0,-1).applyQuaternion(home.quaternion);
const ray = new T.Raycaster();
const pointer = new T.Vector2();
const glass: T.Mesh[] = [];
source.traverse(item => {if (item instanceof T.Mesh && item.userData.glass) glass.push(item);});
const inspectMeshes = [...meshes,...glass];
function inspect(event:PointerEvent) {
  if (mode === 'gap') {select('paint'); return;}
  if (mode === 'portrait') {select('mood'); return;}
  const spot=focus.current();
  if (spot==='gap') {select('gap');return;}
  const observations:Record<string,string>={lock:'도어락　·　문이 덜 닫혀 경고등이 깜박인다.',picture:'액자　·　파도 위를 지나는 여객선이 그려져 있다.',window:'창문　·　유리 너머 검은 수면에 불빛이 흔들린다.'};
  if (observations[spot]) {note.textContent=observations[spot]!;return;}
  pointer.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
  ray.setFromCamera(pointer,camera);
  if (mode==='actor' && ray.intersectObject(person.body).length) {select('portrait');return;}
  const hit = ray.intersectObjects(inspectMeshes,false)[0];
  if (!hit) return;
  const {x,y,z} = hit.point;
  if ((x > -.05 && z > -.07 && z < .12) || (x > .12 && z > -2.2)) select('gap');
  else if (/reader|spindle|lever|diode|escutcheon|aperture/i.test(hit.object.name)) note.textContent='도어락　·　문이 덜 닫혀 경고등이 깜박인다.';
  else if (Math.abs(x)<.12 && z< -1.58 && z> -2.42 && y>1.43 && y<2.03) note.textContent='액자　·　파도 위를 지나는 여객선이 그려져 있다.';
  else if (/window|coaming|gasket/i.test(hit.object.name) || x>.15) note.textContent='창문　·　유리 너머 검은 수면에 불빛이 흔들린다.';
  else note.textContent='';
}
let start: T.Vector2 | undefined;
let dragged = false;
for (const surface of [canvas,inkCanvas]) {
  surface.onpointerdown = event => {
    start = new T.Vector2(event.clientX,event.clientY);
    dragged = false;
    surface.setPointerCapture(event.pointerId);
  };
  surface.onpointermove = event => {
    focus.move(event);
    if (!start) return;
    if (Math.abs(event.clientX-start.x)+Math.abs(event.clientY-start.y)>3) dragged=true;
    if (dragged) {
      look.x=T.MathUtils.clamp(look.x-event.movementX*.003,-.4363,.4363);
      look.y=T.MathUtils.clamp(look.y-event.movementY*.003,-.2618,.2618);
    }
  };
  surface.onpointerup = event => {if(start && !dragged) inspect(event); start=undefined;};
  surface.onpointerleave = () => focus.clear();
  surface.onpointercancel = () => {start=undefined;};
}
addEventListener('keydown',event => keys.add(event.code));
addEventListener('keyup',event => keys.delete(event.code));
addEventListener('blur',() => keys.clear());
function resize() {
  renderer.setSize(innerWidth,innerHeight,false);
  ink?.renderer.resize(innerWidth,innerHeight);
  if (ink) inkFov = 0;
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
}
resize();
addEventListener('resize',resize);
select(params.get('mode') ?? 'paint');
if (params.has('clean')) document.body.classList.add('clean');
const inkPosition = new T.Vector3(Infinity,0,0);
const inkOrientation = new T.Quaternion();
let inkFov = 0;
let previous = performance.now();
function draw(now:number) {
  const ease = 1-Math.exp(-Math.min(.1,(now-previous)/1000)*9);
  previous=now;
  const isPerson = mode === 'actor' || mode === 'portrait';
  const aim = mode === 'gap' ? gap : mode === 'portrait' ? portrait : mode === 'actor' ? actorView : home;
  const lateral = params.has('lean') ? Number(params.get('lean')) : Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  const scale = mode === 'gap' ? .01 : mode === 'portrait' ? .065 : .4;
  lean.set(T.MathUtils.clamp(lateral,-1,1)*scale,Number(keys.has('KeyW'))*scale);
  target.copy(aim.position).addScaledVector(side,lean.x).addScaledVector(forward,lean.y);
  if (mode==='ink' && inkFov === 0) {
    camera.position.copy(target);
    camera.fov=aim.fov;
  }
  if (aim === home) target.x = Math.min(-.13,target.x);
  camera.position.lerp(target,ease);
  const freedom = mode==='gap' || mode==='portrait' ? .3 : 1;
  rot.setFromQuaternion(aim.quaternion,'YXZ');
  rot.y+=look.x*freedom;
  rot.x+=look.y*freedom;
  camera.quaternion.slerp(orientation.setFromEuler(rot),ease);
  camera.fov=T.MathUtils.lerp(camera.fov,aim.fov,ease);
  camera.updateProjectionMatrix();
  painting.uniforms.lateral.value=(isPerson || mode==='gap') ? 0 : (camera.position.x-home.position.x)*side.x/.4 + (camera.position.z-home.position.z)*side.z/.4;
  painting.uniforms.peek.value=T.MathUtils.lerp(painting.uniforms.peek.value,Number(mode==='gap'),ease);
  painting.uniforms.blink.value=params.has('clean') ? 1 : .10+.90*T.MathUtils.smoothstep(Math.cos(now*.0048),-.3,.24);
  person.body.visible=person.shadow.visible=isPerson;
  if (isPerson) person.update(now/1000,guarded);
  if (mode==='paint' || mode==='ink') focus.update();
  const showInk=mode==='ink' && !!ink;
  canvas.hidden=showInk;
  inkCanvas.hidden=!showInk;
  if (showInk && ink) {
    if (inkPosition.distanceToSquared(camera.position) > 1e-7 ||
        inkOrientation.angleTo(camera.quaternion) > .0003 || Math.abs(inkFov-camera.fov) > .01) {
      ink.renderer.draw(ink.scene,camera,1,false,true);
      inkPosition.copy(camera.position);
      inkOrientation.copy(camera.quaternion);
      inkFov=camera.fov;
    }
  }
  else renderer.render(scene,camera);
  document.documentElement.dataset.ready='true';
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
