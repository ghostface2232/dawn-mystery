import * as T from 'three';
import { art } from './projection';

export async function createPerson() {
  const loader = new T.TextureLoader();
  const textures = await Promise.all(['yujin','guarded'].map(name => loader.loadAsync(art + name + '.png')));
  const height = 1.70;
  const geometry = new T.PlaneGeometry(height/2, height, 60, 100);
  geometry.translate(0,height/2,0);
  const base = geometry.getAttribute('position').clone();
  const uv = geometry.getAttribute('uv');
  const material = new T.ShaderMaterial({
    uniforms: {image: {value:textures[0]}, closure:{value:0}, eyes:{value:new T.Vector4()}},
    vertexShader: 'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D image;
      uniform vec4 eyes;
      uniform float closure;
      void main(){
        vec2 uv=st;
        for(int i=0;i<2;i++){
          vec2 center=i==0?eyes.xy:eyes.zw;
          vec2 delta=(st-center)/vec2(.024,.006);
          float mask=1.-smoothstep(.15,1.,length(delta));
          uv.y+=closure*mask*.007;
        }
        vec4 pixel=texture2D(image,uv);
        if(pixel.a<.24)discard;
        gl_FragColor=pixel;
      }`,
    transparent: true,
  });
  const body = new T.Mesh(geometry,material);
  body.position.set(-.88,.014,-2.82);
  const shadow = new T.Mesh(new T.PlaneGeometry(.8,.55), new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 st;void main(){
      float a=exp(-dot(pow(abs(st-vec2(.37,.55))*vec2(8.,5.),vec2(2.)),vec2(1.)));
      float b=exp(-dot(pow(abs(st-vec2(.65,.55))*vec2(8.,5.),vec2(2.)),vec2(1.)));
      gl_FragColor=vec4(0.,0.,0.,.65*min(1.,a+b));}`,
  }));
  shadow.rotation.x = -Math.PI/2;
  shadow.position.copy(body.position);
  const bump = (x:number,y:number,cx:number,cy:number,w:number,h:number) =>
    Math.exp(-(((x-cx)/w)**2 + ((y-cy)/h)**2));
  const relief = new Float32Array(base.count);
  for (let i=0; i<base.count; i++) {
    const x=uv.getX(i), y=uv.getY(i);
    relief[i]=.08*bump(x,y,.52,.62,.26,.38)+.085*bump(x,y,.53,.91,.11,.08)
      +.055*bump(x,y,.58,.905,.03,.021)+.12*bump(x,y,.61,.76,.10,.07);
  }
  return {body, shadow, update(time:number, guarded:boolean) {
    material.uniforms.image!.value = textures[guarded ? 1 : 0];
    material.uniforms.eyes!.value.set(...(guarded ? [.535,.903,.601,.901] : [.526,.934,.593,.928]));
    material.uniforms.closure!.value = Math.max(0,1-Math.abs(time%4.9-3.2)/.1);
    const pos=geometry.getAttribute('position');
    const breath=Math.sin(time*1.65), glance=Math.sin(time*.78);
    for(let i=0;i<base.count;i++) {
      const y=uv.getY(i), head=T.MathUtils.smoothstep(y,.82,.90);
      pos.setXYZ(i,base.getX(i)+.005*y*y*glance+.003*head*glance,
        base.getY(i)+.0035*breath*y,relief[i]!+.003*head*glance);
    }
    pos.needsUpdate=true;
  }};
}
