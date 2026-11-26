import * as T from 'three';

// The opaque ink and physical passes share the same receiver depth. Glass is
// composited afterwards so it can transmit the already-resolved pen strokes.
export function glazing(meshes:T.Mesh[],env:T.Texture,depth:T.DepthTexture) {
  const scene=new T.Scene();
  const uniforms={
    sky:{value:env},opaqueDepth:{value:depth},pixel:{value:new T.Vector2()},
    illustrated:{value:true}
  };
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`varying vec3 point,n;
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        n=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      uniform sampler2D sky,opaqueDepth;
      uniform vec2 pixel;
      uniform bool illustrated;
      varying vec3 point,n;
      void main(){
        if(gl_FragCoord.z>texture2D(opaqueDepth,gl_FragCoord.xy*pixel).r+.000001)discard;
        vec3 eye=normalize(cameraPosition-point),normal=normalize(n);
        vec3 r=reflect(-eye,normal);
        float angle=abs(dot(eye,normal));
        float fresnel=.034+.76*pow(1.-angle,5.);
        vec2 uv=vec2(atan(r.z,r.x)*.159155+.5,asin(clamp(r.y,-1.,1.))*.31831+.5);
        vec3 reflected=texture2D(sky,uv).rgb*.35;
        // Mirror the actual run of deckhead lights on the interior of the glass.
        if(r.y>.012){
          vec2 hit=point.xz+r.xz*((2.447-point.y)/r.y);
          vec2 dist=abs(vec2(hit.x+.43,mod(hit.y+.68+1.,2.)-1.));
          float lamp=(1.-smoothstep(.14,.17,dist.x))*(1.-smoothstep(.23,.26,dist.y));
          reflected+=vec3(1.6,1.51,1.37)*lamp;
        }
        vec3 rgb=pow(reflected/(reflected+.7),vec3(.4545));
        if(illustrated)rgb=vec3(dot(rgb,vec3(.22,.70,.08)));
        gl_FragColor=vec4(rgb,fresnel*(illustrated?.25:.64)+.019);
      }`
  });
  for(const mesh of meshes){
    const pane=new T.Mesh(mesh.geometry,material);
    pane.matrixAutoUpdate=false;pane.matrix.copy(mesh.matrixWorld);
    scene.add(pane);
  }
  return {scene,uniforms};
}
