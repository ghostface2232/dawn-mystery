import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { restAngle } from '../../world/walker';

export function pose(gap = false, wide = true) {
  const camera = new T.PerspectiveCamera(wide ? 96 : 60, 1.6, .018, 155);
  if (gap) {
    camera.position.set(-.11, 1.21, .065);
    camera.lookAt(1.50, 1.34, -.89);
  } else {
    camera.position.set(-.49, 1.6, .255);
    camera.rotation.set(-.068, -.642, 0, 'YXZ');
  }
  camera.updateMatrixWorld();
  return camera;
}

export function projector(view: string | null) {
  const camera = pose(view === 'gap', view !== 'detail');
  if (view === 'offset') {
    camera.position.set(-1.15, 1.6, .42);
    camera.lookAt(-.76, 1.42, -3.4);
    camera.updateMatrixWorld();
  }
  if (view === 'left') {
    camera.position.add(new T.Vector3(-.4,0,0).applyQuaternion(camera.quaternion));
    camera.fov=60;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  if (view === 'right') {
    camera.position.add(new T.Vector3(.4,0,0).applyQuaternion(camera.quaternion));
    camera.updateMatrixWorld();
  }
  return camera;
}

export async function loadDeck() {
  const { scene } = await new GLTFLoader().loadAsync('/assets/deck3.glb');
  const meshes: T.Mesh[] = [];
  scene.traverse(object => {
    if (object.userData.interactable === 'cabin301') object.rotation.y = restAngle;
    if (!(object instanceof T.Mesh)) return;
    object.visible = !(object.userData.glass || object.userData.volume);
    if (object.visible) meshes.push(object);
  });
  scene.updateMatrixWorld(true);
  return { scene, meshes };
}

export function guideMaterial(mesh: T.Mesh, index: number, channel: string) {
  if (channel === 'normals') return new T.MeshNormalMaterial();
  if (channel === 'depth') return new T.ShaderMaterial({
    vertexShader: 'varying float d; void main(){vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying float d;void main(){gl_FragColor=vec4(vec3(log2(1.+d)/5.),1.);}',
  });
  if (channel === 'ids') return new T.MeshBasicMaterial({ color: (Math.imul(index + 1, 0x9e3779) >>> 0) & 0xffffff });
  const original = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const color = original instanceof T.MeshStandardMaterial ? original.color : new T.Color(.45,.45,.45);
  return new T.MeshLambertMaterial({ color: mesh.userData.clue === 'crimson' ? 0xdc1436 : color,
    vertexColors: !!mesh.geometry.getAttribute('color') });
}



