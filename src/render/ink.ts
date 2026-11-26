import * as T from 'three';
import { glazing } from './glass';
import { finishFor,loadFinishes } from './finishes';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function paper() {
  const size = 256;
  const data = new Uint8Array(size * size);
  let state = 301;
  for (let i = 0; i < data.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    data[i] = state >>> 24;
  }
  const tex = new T.DataTexture(data, size, size, T.RedFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const diode = {value: 1};
const fiber = {value: paper()};
const illustration={value:true};
const captureProbe={value:false};
export async function prepareDeck(scene:T.Scene){
  const [env,materials]=await Promise.all([
    new HDRLoader().loadAsync('/assets/hdri/kloppenheim_07_puresky_2k.hdr'),
    loadFinishes()
  ]);
  env.mapping=T.EquirectangularReflectionMapping;
  scene.environment=env;
  scene.environmentIntensity=.22;
  for(const material of materials.values())styleMaterial(material);
  return materials;
}

function styleMaterial(surface:T.MeshStandardMaterial){
  surface.onBeforeCompile = shader => {
    shader.uniforms.fiber = fiber;
    shader.uniforms.diode = diode;
    shader.uniforms.illustration=illustration;
    shader.uniforms.captureProbe=captureProbe;
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>', 'float castShadowInk=0.;\n#include <lights_physical_fragment>')
      .replace('#include <shadowmap_pars_fragment>', `
        #include <shadowmap_pars_fragment>
        vec2 receiverGradient(vec4 projected){
          vec3 p=projected.xyz/projected.w;
          vec3 dx=dFdx(p),dy=dFdy(p);
          float det=dx.x*dy.y-dx.y*dy.x;
          return abs(det)>.000000000001?vec2(dy.y*dx.z-dx.y*dy.z,dx.x*dy.z-dy.x*dx.z)/det:vec2(0.);
        }
        float fixtureShadow(sampler2D sm,vec2 size,float intensity,float bias,float radius,vec4 projected,vec2 slope){
          vec3 p=projected.xyz/projected.w;
          if(any(lessThan(p,vec3(0.))) || any(greaterThan(p,vec3(1.))))return 1.;
          float receiver=p.z+bias;
          vec2 texel=1./size;
          float sum=0., blockers=0.;
          for(int i=0;i<5;i++){
            float a=float(i)*2.4;
            float z=textureLod(sm,p.xy+vec2(cos(a),sin(a))*texel*3.,0.).r;
            if(z<receiver){sum+=z;blockers+=1.;}
          }

          float delta=max(0.,receiver-sum/max(blockers,1.));
          float spread=1.65+min(9.,delta*projected.w*size.x*.62)*smoothstep(0.,3.,blockers);
          float shadow=0.;
          for(int i=0;i<8;i++){
            float a=float(i)*2.4;
            vec2 uv=p.xy+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/8.)*spread*texel;
            vec2 cell=uv*size-.5, f=fract(cell), base=(floor(cell)+.5)*texel;
            float tapDepth=receiver+clamp(dot(slope,base-p.xy),-.012,.012);
            float a0=step(tapDepth,textureLod(sm,base,0.).r);
            float a1=step(tapDepth+slope.x*texel.x,textureLod(sm,base+vec2(texel.x,0.),0.).r);
            float b0=step(tapDepth+slope.y*texel.y,textureLod(sm,base+vec2(0.,texel.y),0.).r);
            float b1=step(tapDepth+dot(slope,texel),textureLod(sm,base+texel,0.).r);
            shadow+=mix(mix(a0,a1,f.x),mix(b0,b1,f.x),f.y);
          }
          return mix(1.,shadow*.125,intensity);
        }
      `)
      .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin
        .replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( spotShadowMap([^;]+) : 1\.0;/,`
          {
            vec2 slope=receiverGradient(vSpotLightCoord[ i ]);
            float visibility=(directLight.visible && receiveShadow)?fixtureShadow(spotShadowMap[ i ],
              spotLightShadow.shadowMapSize,spotLightShadow.shadowIntensity,spotLightShadow.shadowBias,
              spotLightShadow.shadowRadius,vSpotLightCoord[ i ],slope):1.;
            float incident=dot(directLight.color,vec3(.2126,.7152,.0722))*max(0.,dot(geometryNormal,directLight.direction));
            castShadowInk=max(castShadowInk,(1.-visibility)*smoothstep(.035,.88,incident));
            directLight.color*=visibility;
          }`)
        .replace('getSpotLightInfo( spotLight, geometryPosition, directLight );',`
          getSpotLightInfo(spotLight,geometryPosition,directLight);
          if(spotLight.distance>5.8 && spotLight.distance<5.95){
            vec3 local=transpose(mat3(viewMatrix))*(geometryPosition-spotLight.position);
            // Crosswise deckhead baffles cut longitudinal spill as a function of
            // emission angle. This remains fixed to each physical fixture.
            float slope=abs(local.z-.42*local.x)/max(.12,-local.y);
            directLight.color*=mix(1.,.12,smoothstep(.14,.47,slope));
          }
        `))
      .replace('#include <map_fragment>', `
        if(!illustration){
          #include <map_fragment>
          // A finish's authored tone modulates its measured reflectance.
          diffuseColor.rgb*=.023+2.06*pow(tag.x,1.85);
        }else diffuseColor.rgb=vec3(pow(tag.x,2.));
      `)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=roughness;
        #ifdef USE_ROUGHNESSMAP
          if(!illustration)roughnessFactor=clamp(roughness*.42+.68*texture2D(roughnessMap,vRoughnessMapUv).g,.11,1.);
        #endif
      `)
      .replace('#include <normal_fragment_maps>',`
        if(!illustration){
          #include <normal_fragment_maps>
          #ifndef USE_NORMALMAP
            float stipple=texture(fiber,paperPosition.zy*2.7+paperPosition.x*.53).r;
            normal=normalize(normal+.005*vec3(stipple-.5,.5-stipple,0.));
          #endif
        }
      `);
    shader.vertexShader = `attribute vec4 ink;
      varying vec3 paperPosition;varying vec4 tag;
      ` + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        paperPosition = (modelMatrix * vec4(transformed, 1.)).xyz;
        tag = ink;
      `);
    shader.fragmentShader = `
      uniform sampler2D fiber;
      uniform float diode;
      uniform bool illustration,captureProbe;
      varying vec3 paperPosition;varying vec4 tag;
      layout(location=1) out vec4 features;
      float tooth(vec2 p) {
        return .55*texture(fiber,p*1.5).r + .30*texture(fiber,p*.35).r
          + .15*texture(fiber,p*vec2(.043,.115)).r-.5;
      }
      ` + shader.fragmentShader.slice(0, shader.fragmentShader.indexOf('#include <opaque_fragment>')) + `
        vec3 n = inverseTransformDirection(nonPerturbedNormal,viewMatrix);
        vec3 weights = pow(abs(n),vec3(6.));
        weights /= max(.001,dot(weights,vec3(1.)));
        float grain = dot(weights, vec3(tooth(paperPosition.zy),tooth(paperPosition.xz),tooth(paperPosition.xy)));
        if(tag.w>.5)outgoingLight+=vec3(.83,.66,.43)*(.76+.24*cos((paperPosition.y-1.44)*21.));
        float light = sqrt(max(0.,dot(outgoingLight,vec3(.2126,.7152,.0722))))*.84;
        light+=metalnessFactor*tag.x*(.38+.23*max(n.y,0.));
        if(tag.x>.965) light = 1.;
        // Quantize the illumination after the BRDF and shadow evaluation.
        // The substrate retains its authored reflectance across all four washes.
        float exposure=light/max(.075,tag.x);
        float gradient=fwidth(exposure)/max(.00001,length(fwidth(paperPosition)));
        float band=exposure+.045*grain*smoothstep(.08,.6,gradient);
        float width=.022+min(.04,fwidth(exposure)*.7);
        float washLevel=.23+.35*smoothstep(.37-width,.37+width,band)
                           +.34*smoothstep(.65-width,.65+width,band)
                           +.32*smoothstep(1.26-width,1.26+width,band);
        float grey=mix(tag.x*washLevel,light,.13);
        grey=clamp(grey*(1.-.47*castShadowInk),.029,.92)+.058*grain;
        if(tag.x>.965)grey=.935+.025*grain;
        gl_FragColor=vec4(grey,tag.y/3.,tag.y>2.5?diode:1.,1.);
        if(!illustration){
          vec3 radiance=outgoingLight;
          if(tag.x>.965)radiance+=vec3(3.1,2.84,2.56);
          if(tag.y>2.5)radiance=vec3(4.,.012,.033)*diode;
          gl_FragColor=vec4(captureProbe?radiance:pow(radiance/(radiance+vec3(.67)),vec3(1./2.2)),1.);
        }
        vec2 oct=n.xy/(abs(n.x)+abs(n.y)+abs(n.z));
        if(n.z<0.) oct=(1.-abs(oct.yx))*sign(oct+.000001);
        features=vec4(oct*.5+.5,mod(tag.z,256.)/255.,floor(tag.z/256.)/255.);
      }`;
  };}

export function lightDeck(scene: T.Scene, kit: T.Object3D) {
  scene.add(new T.HemisphereLight(0xe8efff,0xc0b3a7,.90));
  kit.traverse(anchor=>{
    const kind=anchor.userData.lightAnchor;
    if(!kind)return;
    const p=anchor.getWorldPosition(new T.Vector3());
    const lounge=kind==='lounge' || kind==='wash', bedside=kind==='bedside' || kind==='reading';
    const light=new T.SpotLight(bedside?0xffce89:lounge?0xffe1b3:0xffeed8,bedside?4:lounge?28:Math.abs(p.z)<1?14:10,bedside?3:kind==='panel'?5.9:6,
      bedside?1.12:lounge?1.24:1.28,.47,2);
    light.position.copy(p);
    light.target.position.set(p.x+(bedside?-.32:.18),0,p.z+.27);
    if(kind==='panel' && Math.abs(p.z)<1){
      // The forward panel's optic aims at the cabin threshold and hardware.
      light.angle=.84;
      light.target.position.set(-.02,1.11,-.24);
    }
    if(kind==='wash')light.target.position.set(-1.03,1.20,-14.94);
    if(kind==='reading')light.target.position.set(2.63,.70,.61);
    light.castShadow=kind!=='wash' && (kind!=='panel' || Math.abs(p.z)<1.1 || Math.round((p.z+.68)/2)%2===0);
    light.shadow.mapSize.setScalar(kind==='panel' && Math.abs(p.z)<1?3072:512);
    light.shadow.camera.near=.06;
    light.shadow.bias=-.00022;
    light.shadow.normalBias=.002;
    scene.add(light,light.target);
  });
}
// Batch static draws while retaining a per-object identifier at every vertex.
export function inkBatch(meshes:T.Mesh[],parent:T.Object3D,materials:Awaited<ReturnType<typeof loadFinishes>>) {
  const groups=new Map<ReturnType<typeof finishFor>,T.Mesh[]>();
  for(const mesh of meshes){const key=finishFor(mesh);if(!groups.has(key))groups.set(key,[]);groups.get(key)!.push(mesh);}
  for(const [finish,group] of groups)batchFinish(group,parent,materials.get(finish)!);
}
let objectId=1;
function batchFinish(meshes:T.Mesh[],parent:T.Object3D,surface:T.Material) {
  parent.updateWorldMatrix(true,false);
  const inverse=parent.matrixWorld.clone().invert();
  const parts=meshes.map(mesh=>{
    mesh.updateWorldMatrix(true,false);
    const source=mesh.geometry;
    const geom=source.index ? source.toNonIndexed() : source.clone();
    geom.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    const count=geom.getAttribute('position').count;
    const color=geom.getAttribute('color');
    const flag=({amber:1,cyan:2,crimson:3} as Record<string,number>)[mesh.userData.clue] ?? 0;
    const tags=new Float32Array(count*4);
    const id=objectId++;
    const uv=new Float32Array(count*2);
    const positions=geom.getAttribute('position'),normals=geom.getAttribute('normal');
    for(let j=0;j<count;j++){
      tags.set([color?.getX(j)??.5,flag,id,mesh.userData.backlit?1:0],j*4);
      const nx=Math.abs(normals.getX(j)),ny=Math.abs(normals.getY(j)),nz=Math.abs(normals.getZ(j));
      uv[j*2]=nx>ny && nx>nz?positions.getZ(j):positions.getX(j);
      uv[j*2+1]=ny>nx && ny>nz?positions.getZ(j):positions.getY(j);
    }
    for(const key of Object.keys(geom.attributes)) if(key!=='normal' && key!=='position') geom.deleteAttribute(key);
    geom.setAttribute('uv',new T.BufferAttribute(uv,2));
    geom.setAttribute('ink',new T.BufferAttribute(tags,4));
    mesh.visible=false;
    return geom;
  });
  const merged=mergeGeometries(parts)!;
  const batch=new T.Mesh(merged,surface);
  batch.castShadow=batch.receiveShadow=true;
  parent.add(batch);
  parts.forEach(g=>g.dispose());
}

export function createInkRenderer(canvas:HTMLCanvasElement) {
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:false});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.BasicShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const target=new T.WebGLRenderTarget(1,1,{count:2,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  target.textures[0]!.generateMipmaps=true;
  target.textures[0]!.minFilter=T.LinearMipmapLinearFilter;
  target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const uniforms={
    wash:{value:target.textures[0]}, feat:{value:target.textures[1]}, depthMap:{value:target.depthTexture},
    sky:{value:null as T.Texture|null},illustration, pixel:{value:new T.Vector2()}, viewToWorld:{value:new T.Matrix4()}, invProj:{value:new T.Matrix4()}
  };
  const post=new T.ShaderMaterial({
    glslVersion:T.GLSL3,depthTest:false,depthWrite:false,uniforms,
    vertexShader:`out vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D wash,feat,depthMap,sky;
      uniform bool illustration;
      uniform vec2 pixel;
      uniform mat4 viewToWorld,invProj;
      in vec2 uv0;out vec4 result;
      vec3 decodeNormal(vec2 encoded){
        vec2 v=encoded*2.-1.;
        vec3 n=vec3(v,1.-abs(v.x)-abs(v.y));
        if(n.z<0.)n.xy=(1.-abs(n.yx))*sign(n.xy+.000001);
        return normalize(n);
      }
      float edge(vec2 uv,vec4 a,float d){
        vec4 b=texture(feat,uv);
        float depthDelta=abs(texture(depthMap,uv).r-d)/max(.0001,1.-d);
        float crease=1.-dot(decodeNormal(a.xy),decodeNormal(b.xy));
        float different=step(.001,length(a.zw-b.zw));
        return max(smoothstep(.08,.30,crease),different*smoothstep(.002,.03,depthDelta));
      }
      void main(){
        vec4 a=texture(feat,uv0), base=textureLod(wash,uv0,0.);
        float d=texture(depthMap,uv0).r;
        vec3 dir=normalize(mat3(viewToWorld)*(invProj*vec4(uv0*2.-1.,1.,1.)).xyz);
        if(d>=.9999999){
          vec2 skyUv=vec2(atan(dir.z,dir.x)*.159155+.5,asin(clamp(dir.y,-1.,1.))*.31831+.5);
          vec3 radiance=textureLod(sky,skyUv,0.).rgb*.03;
          vec3 skyColor=pow(radiance/(radiance+.85),vec3(.4545));
          float cloud=dot(skyColor,vec3(.22,.7,.08));
          result=vec4(illustration?vec3(.022+.23*cloud+.035*smoothstep(.30,.42,cloud)):skyColor,1.);
          return;
        }
        vec4 vp=invProj*vec4(uv0*2.-1.,d*2.-1.,1.);
        vec3 center=vp.xyz/vp.w;
        vec2 en=a.xy*2.-1.;
        vec3 wn=vec3(en,1.-abs(en.x)-abs(en.y));
        if(wn.z<0.)wn.xy=(1.-abs(wn.yx))*sign(wn.xy+.000001);
        vec3 vn=normalize(transpose(mat3(viewToWorld))*wn);
        float ao=0.;
        for(int i=0;i<8;i++){
          float angle=float(i)*2.39996;
          float radius=(i%2==0?.047:.148);
          vec2 suv=uv0+vec2(cos(angle),sin(angle))*pixel*min(42.,radius/(-center.z*pixel.y));
          float sd=textureLod(depthMap,suv,0.).r;
          vec4 sp=invProj*vec4(suv*2.-1.,sd*2.-1.,1.);
          vec3 delta=sp.xyz/sp.w-center;
          float dist=max(.0001,length(delta));
          ao+=max(0.,dot(vn,delta/dist)-.12)*(1.-smoothstep(.01,.25,dist));
        }
        float contact=1.-clamp(ao*.135,0.,.48);
        if(!illustration){result=vec4(base.rgb*contact,1.);return;}


        float phase=dot(dir,vec3(1.8,3.7,.9))*870.;
        float hatch=cos(phase)*exp(-fwidth(phase)*.9)*.004;
        float wobble=.86+.14*sin(dot(dir,vec3(78.,91.,163.)));
        vec2 stepUV=pixel*(1.03+.30*wobble);
        float line=max(max(edge(uv0+vec2(stepUV.x,0),a,d),edge(uv0-vec2(stepUV.x,0),a,d)),
                       max(edge(uv0+vec2(0,stepUV.y),a,d),edge(uv0-vec2(0,stepUV.y),a,d)));
        line*=mix(.43,1.,smoothstep(.04,.35,1./max(.01,-center.z)));
        float tone=mix((base.r+hatch*(1.-base.r))*contact,.025,line*.91*(1.-smoothstep(.79,.9,base.r)));
        float halo=0.;
        for(int i=0;i<8;i++){
          vec2 offset=vec2(cos(float(i)*.7854),sin(float(i)*.7854))*pixel*3.;
          vec4 bulb=textureLod(wash,uv0+offset,0.);
          halo+=step(.98,bulb.g)*bulb.b;
        }
        tone+=halo*.009+textureLod(wash,uv0,3.).g*.075+textureLod(wash,uv0,4.5).g*.068;
        vec3 rgb=vec3(tone);
        if(base.g>.82)rgb=mix(vec3(.18,.02,.028),vec3(.99,.047,.105),base.b);
        else if(base.g>.50)rgb=vec3(.09,.86,.94);
        else if(base.g>.16)rgb=vec3(.99,.67,.12);
        result=vec4(rgb,1.);
      }`
  });
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),post);
  // Resolve diagonal ink strokes after ID decoding. Keeping clue pixels on
  // their own mask avoids mixing hues at a hairline emissive surface.
  const inkTarget=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const resolve=new T.Mesh(screen.geometry,new T.ShaderMaterial({
    glslVersion:T.GLSL3,depthTest:false,depthWrite:false,
    uniforms:{illustration,inkImage:{value:inkTarget.texture},pixel:uniforms.pixel},
    vertexShader:post.vertexShader,
    fragmentShader:`
      uniform sampler2D inkImage;uniform vec2 pixel;uniform bool illustration;in vec2 uv0;out vec4 result;
      void main(){
        vec3 c=texture(inkImage,uv0).rgb;
        if(illustration && c.r!=c.g){result=vec4(c,1.);return;}
        float nw=texture(inkImage,uv0-pixel*.5).g;
        float ne=texture(inkImage,uv0+pixel*vec2(.5,-.5)).g;
        float sw=texture(inkImage,uv0+pixel*vec2(-.5,.5)).g;
        float se=texture(inkImage,uv0+pixel*.5).g;
        vec2 tangent=vec2(sw+se-nw-ne,nw+sw-ne-se);
        float contrast=max(abs(tangent.x),abs(tangent.y));
        tangent*=pixel/max(contrast,.045);
        vec3 smoothed=.5*(texture(inkImage,uv0+tangent*.48).rgb+texture(inkImage,uv0-tangent*.48).rgb);
        if(illustration)smoothed=vec3(smoothed.g);
        result=vec4(mix(c,smoothed,smoothstep(.04,.18,contrast)),1.);
      }`
  }));
  let panes:ReturnType<typeof glazing>|undefined;
  const ortho=new T.Camera();
  return {
    captureReflections(scene:T.Scene,materials:Awaited<ReturnType<typeof loadFinishes>>){
      const cube=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
      const camera=new T.CubeCamera(.03,100,cube);
      camera.position.set(-1.03,1.45,-.38);
      captureProbe.value=true;illustration.value=false;
      renderer.shadowMap.needsUpdate=true;
      camera.update(renderer,scene);
      captureProbe.value=false;illustration.value=true;
      const baker=new T.PMREMGenerator(renderer);
      const reflection=baker.fromCubemap(cube.texture);
      for(const material of materials.values()){
        if(material.metalness>.5 || material.roughness<.32){
          material.envMap=reflection.texture;material.envMapIntensity=.83;material.needsUpdate=true;
        }
      }
      baker.dispose();cube.dispose();
    },
    setGlass(meshes:T.Mesh[],env:T.Texture){panes=glazing(meshes,env,target.depthTexture!);uniforms.sky.value=env;},
    resize(w:number,h:number){
      renderer.setSize(w,h,false);target.setSize(w,h);inkTarget.setSize(w,h);uniforms.pixel.value.set(1/w,1/h);
    },
    draw(scene:T.Scene,camera:T.PerspectiveCamera,strength:number,shadowDirty:boolean,ink:boolean){
      illustration.value=ink;
      diode.value=strength;
      renderer.shadowMap.needsUpdate=shadowDirty;
      uniforms.invProj.value.copy(camera.projectionMatrixInverse);
      camera.updateMatrixWorld();uniforms.viewToWorld.value.copy(camera.matrixWorld);
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      renderer.setRenderTarget(inkTarget);renderer.render(screen,ortho);
      if(panes){
        panes.uniforms.pixel.value.copy(uniforms.pixel.value);
        panes.uniforms.illustrated.value=ink;
        renderer.autoClear=false;
        renderer.render(panes.scene,camera);
        renderer.autoClear=true;
      }
      renderer.setRenderTarget(null);renderer.render(resolve,ortho);
    }
  };
}
