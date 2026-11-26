import * as T from 'three';
import { loadDeck, projector, guideMaterial } from '../../render/painted/deck';

const params = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!;
const renderer = new T.WebGLRenderer({canvas, antialias:true, preserveDrawingBuffer:true});
renderer.setSize(innerWidth,innerHeight,false);
const { scene, meshes } = await loadDeck();
const camera = projector(params.get('view'));
const channel = params.get('guide') ?? 'base';
meshes.forEach((mesh,index) => mesh.material = guideMaterial(mesh,index,channel));
scene.add(new T.HemisphereLight(0xffffff,0x787878,1.3));
const key = new T.DirectionalLight(0xffffff,2);
key.position.set(-2,4,2);
scene.add(key);
renderer.render(scene,camera);
document.querySelector('nav')!.hidden = true;
document.querySelector('header')!.hidden = true;
document.documentElement.dataset.ready = 'true';
