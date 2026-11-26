import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { projector } from './deck';

export const art = '/assets/painted/';
type Patch = [number, number, number, number, number, number, string];
type Atlas = {rows: number; patches: Record<number, Patch>};
const views = ['hall', 'offset', 'gap', 'right', 'left'];

export async function projectedDeck(meshes: T.Mesh[]) {
  const loader = new T.TextureLoader();
  const [plates, depths, fill, detail, surfaces, regions, atlas] = await Promise.all([
    Promise.all(views.map(view => loader.loadAsync(art + view + '.png'))),
    Promise.all(views.map(view => loader.loadAsync(art + view + '-depth.png'))),
    loader.loadAsync(art + 'fill.png'),
    loader.loadAsync(art + 'detail.png'),
    loader.loadAsync(art + 'surfaces.png'),
    fetch(T.DefaultLoadingManager.resolveURL(art + 'surfaces.json')).then(response => response.json() as Promise<Record<number,number[]>>),
    fetch(T.DefaultLoadingManager.resolveURL(art + 'fill.json')).then(response => response.json() as Promise<Atlas>),
  ]);
  for (const depth of depths) {
    depth.magFilter = T.NearestFilter;
    depth.minFilter = T.NearestFilter;
    depth.generateMipmaps = false;
  }
  const uniforms = {
    surfaces: {value: surfaces}, detail: {value: detail}, plates: {value: plates}, depths: {value: depths}, fill: {value: fill},
    transforms: {value: views.map(view => {
      const camera = projector(view);
      return camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
    })},
    lateral: {value: 0}, peek: {value: 0}, blink: {value: 1},
    tile: {value: new T.Vector2(1 / 32, 1 / atlas.rows)},
  };
  const parts = meshes.map((mesh, index) => {
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position') geometry.deleteAttribute(name);
    }
    const key = Math.imul(index + 1, 0x9e3779) & 0xffffff;
    const surfacePatch = atlas.patches[key];
    const count = geometry.getAttribute('position').count;
    const bounds = new Float32Array(count * 4);
    const region=regions[key];
    const rect = region?.slice(0,4);
    const tileRect = region?.slice(4);
    const regionBounds=new Float32Array(count*4);
    const atlasRect=new Float32Array(count*4);
    const info = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      if(rect && tileRect) {
        regionBounds.set(rect,i*4);
        atlasRect.set(tileRect,i*4);
      }
      if (surfacePatch) {
        bounds.set([surfacePatch[0]/1600,1-surfacePatch[3]/1000,surfacePatch[2]/1600,1-surfacePatch[1]/1000],i*4);
        info.set([surfacePatch[4]/32,1-(surfacePatch[5]+1)/atlas.rows,views.indexOf(surfacePatch[6]),0],i*4);
      } else info[i*4+2] = -1;
      info[i*4+3] = mesh.userData.clue === 'crimson' ? 1 : 0;
    }
    geometry.setAttribute('regionBounds',new T.BufferAttribute(regionBounds,4));
    geometry.setAttribute('atlasRect',new T.BufferAttribute(atlasRect,4));
    geometry.setAttribute('bounds',new T.BufferAttribute(bounds,4));
    geometry.setAttribute('patchInfo',new T.BufferAttribute(info,4));
    return geometry;
  });
  // A distant receiver carries harbor lights through open sky pixels.
  const sky = new T.SphereGeometry(115,48,32).toNonIndexed();
  sky.scale(-1,1,1);
  sky.deleteAttribute('uv');
  sky.deleteAttribute('normal');
  const skyCount=sky.getAttribute('position').count;
  sky.setAttribute('bounds',new T.Float32BufferAttribute(new Float32Array(skyCount*4),4));
  const skyTags=new Float32Array(skyCount*4);
  for(let i=0;i<skyCount;i++) skyTags[i*4+2]=-2;
  sky.setAttribute('patchInfo',new T.Float32BufferAttribute(skyTags,4));
  for(const attribute of ['regionBounds','atlasRect']) sky.setAttribute(attribute,new T.Float32BufferAttribute(new Float32Array(skyCount*4),4));
  parts.push(sky);
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec4 bounds, patchInfo, regionBounds, atlasRect;
      uniform mat4 transforms[5];
      varying vec4 frame[5], box, surfacePatch, region, tileRect;
      void main() {
        for (int i=0; i<5; i++) frame[i] = transforms[i] * vec4(position,1.);
        box = bounds;
        region = regionBounds;
        tileRect = atlasRect;
        surfacePatch = patchInfo;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D plates[5], depths[5], fill, detail, surfaces;
      uniform vec2 tile;
      uniform float blink, peek, lateral;
      varying vec4 frame[5], box, surfacePatch, region, tileRect;
      vec2 uvAt(vec4 p) {return .5 + .5*p.xy/max(.0001,p.w);}
      vec2 sampleView(vec4 p, sampler2D image, sampler2D depth) {
        vec2 uv = uvAt(p);
        float z = log2(1.+max(0.,p.w))/5.;
        float mask = 1.-smoothstep(.004,.012,z-texture2D(depth,uv).r);
        if(surfacePatch.z < -1.5) mask = 1.-step(.002,texture2D(depth,uv).r);
        vec2 border = min(uv,1.-uv);
        mask *= smoothstep(0.,.008,min(border.x,border.y))*step(.018,p.w);
        return vec2(texture2D(image,uv).g,mask);
      }
      void main() {
        vec2 first = sampleView(frame[0],plates[0],depths[0]);
        vec2 centerUV = .5 + (uvAt(frame[0])-.5)*1.92366;
        vec2 margin = min(centerUV,1.-centerUV);
        first.x = mix(first.x,texture2D(detail,centerUV).g,smoothstep(.0,.08,min(margin.x,margin.y)));
        vec2 side = sampleView(frame[1],plates[1],depths[1]);
        vec2 gap = sampleView(frame[2],plates[2],depths[2]);
        vec4 source = surfacePatch.z < .5 ? frame[0] : (surfacePatch.z < 1.5 ? frame[1] : (surfacePatch.z < 2.5 ? frame[2] : frame[3]));
        vec2 local = clamp((uvAt(source)-box.xy)/max(box.zw-box.xy,vec2(.0001)),.012,.988);
        float base = surfacePatch.z < 0. ? .14 : texture2D(fill,surfacePatch.xy+tile*local).r;
        vec2 right = sampleView(frame[3],plates[3],depths[3]);
        vec2 left = sampleView(frame[4],plates[4],depths[4]);
        float shade = mix(base,side.x,side.y);
        shade = mix(shade,left.x,left.y);
        shade = mix(shade,right.x,right.y);
        shade = mix(shade,gap.x,gap.y*(1.-right.y)*(1.-side.y));
        shade = mix(shade,first.x,first.y);
        shade = mix(shade,left.x,left.y*smoothstep(.01,.96,-lateral));
        shade = mix(shade,right.x,right.y*smoothstep(.01,.96,lateral));
        // The same painted texels stay on the lettering, hardware and their receivers.
        vec2 localRegion=(centerUV-region.xy)/max(region.zw-region.xy,vec2(.00001));
        vec2 edgeDistance=min(localRegion,1.-localRegion);
        float coverage=smoothstep(-.04,.025,min(edgeDistance.x,edgeDistance.y))*step(.00001,tileRect.z);
        coverage*=smoothstep(.0,.13,min(margin.x,margin.y));
        float extension=texture2D(surfaces,tileRect.xy+clamp(localRegion,0.,1.)*tileRect.zw).r;
        shade=mix(shade,mix(extension,first.x,first.y),coverage);
        shade = mix(shade,gap.x,gap.y*peek);
        gl_FragColor = vec4(mix(vec3(shade),vec3(.92,.045,.14)*blink,surfacePatch.w),1.);
      }`,
  });
  const batch = new T.Mesh(mergeGeometries(parts)!, material);
  parts.forEach(part => part.dispose());
  return {batch, uniforms};
}

