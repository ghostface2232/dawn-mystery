import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { inkBatch,createInkRenderer,lightDeck,prepareDeck } from '../../render/ink';
import { Walker, restAngle } from '../../world/walker';

async function boot(){
  const canvas=document.querySelector('canvas')!;
  const renderer=createInkRenderer(canvas);
  const scene=new T.Scene();
  const {scene:kit}=await new GLTFLoader().loadAsync('/assets/deck3.glb');
  scene.add(kit);
  scene.updateMatrixWorld(true);
  const materials=await prepareDeck(scene);
  lightDeck(scene,kit);
  const meshes:T.Mesh[]=[];
  const glass:T.Mesh[]=[];
  const colliders:T.Mesh[]=[];
  let hinge!:T.Object3D;
  kit.traverse(o=>{
    if(o.userData.interactable==='cabin301')hinge=o;
    if(o instanceof T.Mesh){
      if(o.userData.glass)glass.push(o);
      if(o.userData.collision)colliders.push(o);
      if(o.userData.volume || o.userData.glass)o.visible=false;else meshes.push(o);
    }
  });
  renderer.setGlass(glass,scene.environment!);
  const moving=meshes.filter(m=>hinge.getObjectById(m.id));
  inkBatch(meshes.filter(m=>!moving.includes(m)),kit,materials);
  inkBatch(moving,hinge,materials);
  hinge.rotation.y=restAngle;
  renderer.captureReflections(scene,materials);
  const shot=new URLSearchParams(location.search).get('shot');
  const camera=new T.PerspectiveCamera(60,1,.018,155);
  const walker=shot?null:new Walker(camera,canvas,hinge,meshes,colliders);
  const poses:Record<string,[number,number,number,number,number,number]>={
    reverse:[-1.31,1.6,-6.9,-1.01,1.36,3.8],
    window:[-1.31,1.6,-4.05,1,1.42,-5.5],
    gap:[-.11,1.21,.065,1.50,1.34,-.89],
    cabin:[.39,1.6,-1.89,2.63,1.03,.38],
  };
  const pose=poses[shot??''];
  if(pose){
    camera.position.set(pose[0],pose[1],pose[2]);
    camera.lookAt(pose[3],pose[4],pose[5]);
  }else{
    camera.position.set(-.49,1.6,.255);
    camera.rotation.set(-.068,-.642,0,'YXZ');
  }
  let dirty=true;
  let ink=new URLSearchParams(location.search).get('ink')!=='0';
  window.addEventListener('keydown',e=>{if(e.code==='KeyI' && !e.repeat){ink=!ink;dirty=true;}});
  const resize=()=>{
    renderer.resize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();dirty=true;
  };
  resize();window.addEventListener('resize',resize);
  let last=0;
  let shadowAngle=NaN;
  const frame=(ms:number)=>{
    const t=ms/1000;
    if(walker || dirty){
      walker?.update(Math.min(.04,t-last),t);
      renderer.draw(scene,camera,shot?1:(hinge.rotation.y<restAngle-.002?.08:(Math.cos(t*5)>.12?1:.08)),shadowAngle!==hinge.rotation.y,ink);
      shadowAngle=hinge.rotation.y;
      document.documentElement.dataset.ready='true';dirty=false;
    }
    last=t;requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
void boot();
