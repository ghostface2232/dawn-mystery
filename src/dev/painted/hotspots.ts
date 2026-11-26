import * as T from 'three';

const targets = [
  {id:'lock',name:'도어락 조사',point:new T.Vector3(-.105,1.55,-.08),radius:[.052,.15]},
  {id:'gap',name:'문틈 들여다보기',point:new T.Vector3(-.008,1.50,.009),radius:[.018,.45]},
  {id:'picture',name:'액자 살펴보기',point:new T.Vector3(-.09,1.73,-2),radius:[.16,.27]},
  {id:'window',name:'창밖 살피기',point:new T.Vector3(.01,1.61,-4.1),radius:[.45,.55]},
];

export function hotspots(camera:T.PerspectiveCamera) {
  const label=document.querySelector<HTMLElement>('#hotspot')!;
  const mouse=new T.Vector2(-999,-999);
  const projected=new T.Vector3();
  const spot=new T.Vector2();
  let focus='';
  return {
    move(event:PointerEvent) {mouse.set(event.clientX,event.clientY);},
    clear() {mouse.set(-999,-999); label.hidden=true;focus='';},
    current() {return focus;},
    update() {
      focus='';
      let nearest=1;
      const focal=innerHeight/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
      for (const target of targets) {
        projected.copy(target.point).project(camera);
        if(Math.abs(projected.x)>1 || Math.abs(projected.y)>1 || projected.z>1) continue;
        spot.set((projected.x+1)*innerWidth/2,(1-projected.y)*innerHeight/2);
        const scale=focal/target.point.distanceTo(camera.position);
        const separation=Math.hypot((mouse.x-spot.x)/(20+scale*target.radius[0]!),
          (mouse.y-spot.y)/(20+scale*target.radius[1]!));
        if (separation>=nearest) continue;
        nearest=separation;
        focus=target.id;
        label.textContent='⌖　'+target.name;
        label.style.left=Math.min(innerWidth-90,Math.max(80,spot.x))+'px';
        label.style.top=Math.min(innerHeight-90,Math.max(30,spot.y-28))+'px';
      }
      label.hidden=!focus;
    },
  };
}