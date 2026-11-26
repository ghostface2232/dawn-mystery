import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { Box3, Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { advanceDoor, gap } from './walker';

test('the released leaf stops 30 mm from the frame and the cabinet occludes the entire body volume',async()=>{
  const bytes=await readFile('public/assets/deck3.glb');
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  const nodes:Mesh[]=[];
  scene.traverse(o=>{if(o instanceof Mesh)nodes.push(o);});
  const cabinet=nodes.find(n=>n.name==='Bedside_cabinet')!;
  const marker=nodes.find(n=>n.userData.spot==='body')!;
  const slab=nodes.find(n=>n.name==='Door_slab')!;
  const hinge=slab.parent!;
  let angle=0;
  for(let i=0;i<150;i++)angle=advanceDoor(angle,true,1/120);
  expect(angle).toBeLessThan(-1);
  for(let i=0;i<300;i++)angle=advanceDoor(angle,false,1/120);
  expect(advanceDoor(angle,false,.1)).toBe(angle);
  hinge.rotation.y=angle;
  scene.updateMatrixWorld(true);
  slab.geometry.computeBoundingBox();
  const slabBounds=slab.geometry.boundingBox!;
  const tip=slab.localToWorld(new Vector3(slabBounds.max.x,0,slabBounds.max.z));
  expect(-tip.x).toBeCloseTo(gap,6);

  const body=new Box3().setFromObject(marker);
  const shield=new Box3().setFromObject(cabinet);
  // Every corridor sightline through the opening crosses the jamb plane.
  // Bound that crossing by the entire doorway, including the occupied leaf.
  // Project its corners and the marker corners to a plane inside the solid
  // cabinet. For fixed endpoint X the interpolation is affine in Y/Z;
  // varying endpoint X is monotone, so corners bound the whole continuum.
  const plane=shield.max.x-.01;
  expect(plane).toBeGreaterThan(shield.min.x);
  expect(body.min.x).toBeGreaterThan(plane);
  const openingDepth=slabBounds.max.z-slabBounds.min.z;
  for(const y of [0,slabBounds.max.y-slabBounds.min.y+.012]){
    for(const z of [hinge.position.z-.003,hinge.position.z+openingDepth+.003]){
      const aperture=new Vector3(0,y,z);
      for(const x2 of [body.min.x,body.max.x]){
        for(const y2 of [body.min.y,body.max.y]){
          for(const z2 of [body.min.z,body.max.z]){
            const point=aperture.clone().lerp(new Vector3(x2,y2,z2),plane/x2);
            expect(shield.containsPoint(point)).toBe(true);
          }
        }
      }
    }
  }
});
