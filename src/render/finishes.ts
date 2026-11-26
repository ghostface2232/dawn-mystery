import * as T from 'three';

type Finish = { pattern: RegExp; color: number; rough: number; metal: number; texture?: string; repeat?: number; relief?: number };
const finishes: Finish[] = [
  {pattern:/carpet|cabin_floor/i,color:0x807d81,rough:.94,metal:0,texture:'Carpet012',repeat:1.1,relief:.48},
  {pattern:/duvet|pillow|mattress|curtain|wool_runner|linen_shade/i,color:0xfff7df,rough:.92,metal:0,texture:'rough_linen',repeat:2.4,relief:.24},
  {pattern:/seat|upholstered|chair_(arm|back|pad)/i,color:0x817063,rough:.69,metal:0,texture:'brown_leather',repeat:1.35,relief:.23},
  {pattern:/berth|drawer_front|cabinet|writing_desk|trestle|wardrobe|tabletop|headboard|bentwood|handrail|door_slab/i,color:0xb99c83,rough:.40,metal:.015,texture:'walnut_veneer_02',repeat:.73,relief:.13},
  {pattern:/rose|spindle|escutcheon|lever|paddle|barrel|hinge|nosing|strike|pull|pedestal|rail_bracket|standoff|screw|coaming|conduit|clip|fixing|knuckle|rack_|towel_|sprinkler/i,color:0xe0ded7,rough:.28,metal:.85,texture:'Metal009',repeat:2.8,relief:.09},
  {pattern:/gasket|seal|reader_glass|diode|status_aperture|smoke_chamber|airway/i,color:0xaeb4b7,rough:.29,metal:.12},
  {pattern:/night|harbour|observation|moonlit|sea|reflection/i,color:0x7b939e,rough:.24,metal:.22},
  {pattern:/.*/,color:0xf1eade,rough:.48,metal:.11},
];

const loader = new T.TextureLoader();
const maps = new Map<string,Promise<T.Texture>>();
function loadMap(folder:string,name:string,scale:number) {
  const url='/assets/surfaces/'+folder+'/'+name+'.jpg';
  let task=maps.get(url);
  if(!task){
    task=loader.loadAsync(url).then(t=>{
      t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(scale);
      t.anisotropy=4;
      if(name==='diffuse')t.colorSpace=T.SRGBColorSpace;
      return t;
    });
    maps.set(url,task);
  }
  return task;
}

export function finishFor(mesh:T.Mesh) {
  return finishes.find(f=>f.pattern.test(mesh.name))!;
}

export async function loadFinishes() {
  const out=new Map<Finish,T.MeshStandardMaterial>();
  await Promise.all(finishes.map(async f=>{
    const m=new T.MeshStandardMaterial({color:f.color,roughness:f.rough,metalness:f.metal,side:T.DoubleSide});
    if(f.texture){
      const scale=f.repeat??1;
      const [color,norm,rough]=await Promise.all([
        loadMap(f.texture,'diffuse',scale),
        loadMap(f.texture,'normal_gl',scale),loadMap(f.texture,'roughness',scale),
      ]);
      m.map=color;m.normalMap=norm;m.roughnessMap=rough;
      m.normalScale.setScalar(f.relief??.2);
    }
    m.shadowSide=T.BackSide;
    out.set(f,m);
  }));
  return out;
}
