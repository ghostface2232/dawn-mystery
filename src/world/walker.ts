import * as T from 'three';

export const leafWidth = .92;
export const gap = .03;
export const restAngle = -Math.asin(gap/leafWidth);
export function advanceDoor(angle:number, pushed:boolean, dt:number) {
  const target=pushed ? -1.36 : restAngle;
  return angle+Math.sign(target-angle)*Math.min(Math.abs(target-angle),dt*(pushed?1.5:.78));
}

export type Focus = { id:string; promptKey:string } | null;
export class Walker extends EventTarget {
  focus:Focus=null;
  roll=true;
  private keys=new Set<string>();
  private yaw=-.616;
  private pitch=0;
  private phase=0;
  private eye=1.22;
  private floor=0;
  private peek=false;
  private lean=0;
  private pushed=false;
  private feet=new T.Vector3(-.51,0,.38);
  private ray=new T.Raycaster();
  private look=new T.Vector2();
  private boxes:T.Box3[];
  private slab:T.Mesh;
  private leanSpot:T.Vector3;
  private testPoint=new T.Vector3();
  constructor(private camera:T.PerspectiveCamera, private canvas:HTMLCanvasElement,
    private hinge:T.Object3D, private surfaces:T.Mesh[], colliders:T.Mesh[]) {
    super();
    this.slab=colliders.find(m=>m.parent===hinge)!;
    const spot=hinge.parent!.getObjectByProperty('name','SPOT_gap')!;
    this.leanSpot=spot.getWorldPosition(new T.Vector3());
    this.boxes=colliders.filter(m=>m!==this.slab).map(m=>new T.Box3().setFromObject(m));
    canvas.addEventListener('click',()=>{if(document.pointerLockElement!==canvas) void canvas.requestPointerLock();});
    document.addEventListener('pointerlockchange',()=>{
      if(document.pointerLockElement!==canvas){this.keys.clear();this.peek=false;this.pushed=false;}
    });
    document.addEventListener('mousemove',e=>{
      if(document.pointerLockElement!==canvas || this.peek)return;
      this.yaw-=e.movementX*.0018;
      this.pitch=T.MathUtils.clamp(this.pitch-e.movementY*.0018,-1.42,1.42);
    });
    document.addEventListener('keydown',e=>{
      if(document.pointerLockElement!==canvas)return;
      this.keys.add(e.code);
      if(e.repeat)return;
      if(e.code==='KeyR')this.roll=!this.roll;
      if(e.code==='KeyE' && this.feet.x<0 && this.focus && !this.pushed && Math.abs(hinge.rotation.y-restAngle)<.001)this.peek=true;
      if(e.code==='Space' && this.focus && !this.peek)this.pushed=true;
    });
    document.addEventListener('keyup',e=>{
      this.keys.delete(e.code);
      if(e.code==='Space')this.pushed=false;
      if(e.code==='KeyE')this.peek=false;
    });
  }
  private touchesDoor(x:number,z:number) {
    // Test in hinge space (metres), including rounded capsule corners.
    const p=this.hinge.worldToLocal(this.testPoint.set(x,1,z));
    const dx=p.x-T.MathUtils.clamp(p.x,-.042,0);
    const dz=p.z-T.MathUtils.clamp(p.z,0,leafWidth);
    return dx*dx+dz*dz<.16**2;
  }
  private move(x:number,z:number) {
    if(this.touchesDoor(x,z))return;
    let floor=0;
    for(const b of this.boxes){
      const dx=x-T.MathUtils.clamp(x,b.min.x,b.max.x);
      const dz=z-T.MathUtils.clamp(z,b.min.z,b.max.z);
      if(dx*dx+dz*dz>.16**2 || b.min.y>this.eye+.1)continue;
      if(b.max.y>this.floor+.15)return;
      floor=Math.max(floor,b.max.y);
    }
    this.feet.set(x,0,z);this.floor=floor;
  }
  update(dt:number,t:number) {
    const old=this.hinge.rotation.y;
    this.hinge.rotation.y=advanceDoor(old,this.pushed,dt);
    if(this.touchesDoor(this.feet.x,this.feet.z))this.hinge.rotation.y=old;
    const crouch=this.keys.has('ControlLeft')||this.keys.has('KeyC');
    const v=new T.Vector3(Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA')),0,
      Number(this.keys.has('KeyS'))-Number(this.keys.has('KeyW')));
    if(!this.peek && v.lengthSq()>0) {
      v.normalize().applyAxisAngle(new T.Vector3(0,1,0),this.yaw).multiplyScalar(dt*(crouch?.62:1.18));
      this.move(this.feet.x+v.x,this.feet.z);this.move(this.feet.x,this.feet.z+v.z);
      this.phase+=v.length()*7;
    }
    this.eye=T.MathUtils.damp(this.eye,(crouch?.94:1.56)+this.floor,9,dt);
    this.lean=T.MathUtils.damp(this.lean,this.peek?1:0,11,dt);
    this.camera.position.copy(this.feet);
    this.camera.position.y=this.eye+(v.lengthSq()?Math.sin(this.phase)*.004:0);
    this.camera.position.lerp(this.leanSpot,this.lean);
    const peekYaw=this.yaw+Math.atan2(Math.sin(-1.02-this.yaw),Math.cos(-1.02-this.yaw));
    this.camera.rotation.set(this.pitch*(1-this.lean),T.MathUtils.lerp(this.yaw,peekYaw,this.lean),
      this.roll?Math.sin(t*.52)*.0025:0,'YXZ');
    this.camera.updateMatrixWorld();this.hinge.updateWorldMatrix(true,true);
    this.ray.setFromCamera(this.look,this.camera);this.ray.far=1.6;
    const hit=this.ray.intersectObjects(this.surfaces,false)[0];
    const focus=hit && this.hinge.getObjectById(hit.object.id)?{id:'cabin301',promptKey:'doorGap'}:null;
    if(focus?.id!==this.focus?.id){
      this.focus=focus;this.dispatchEvent(new CustomEvent('focuschange',{detail:focus}));
      this.canvas.dispatchEvent(new CustomEvent('focuschange',{detail:focus}));
    }
  }
}

