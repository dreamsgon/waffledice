import { DiceSFX } from "../dice-so-nice/api.js";
import {
  BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Group,
  Matrix4, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector3,
} from "../dice-so-nice/libs/three.module.min.js";

let rollAsset, sheetTexture;
function loadRoll() {
  rollAsset ??= game.dice3d.DiceFactory.loaderGLTF.loadAsync("modules/tideglass-dice/effects/lucky-roll.glb")
    .then(asset => asset.scene.children[0])
    .catch(error => { rollAsset=undefined; throw error; });
  return rollAsset;
}

function tissue() {
  if (sheetTexture) return sheetTexture;
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#fff9e9";ctx.fillRect(0,0,128,128);
  // A fixed repeat gives each sheet a quilted pattern and a row of tear marks.
  ctx.strokeStyle="#d7e5d8";ctx.lineWidth=2;
  for (const x of [26,65,104]) {
    for (const y of [24,65,106]) {
      ctx.beginPath();ctx.moveTo(x-9,y);ctx.quadraticCurveTo(x-3,y-2,x,y-10);
      ctx.quadraticCurveTo(x+3,y-2,x+9,y);ctx.quadraticCurveTo(x+3,y+2,x,y+10);
      ctx.quadraticCurveTo(x-3,y+2,x-9,y);ctx.stroke();
    }
  }
  ctx.strokeStyle="#9c9e90";ctx.lineWidth=2.7;ctx.setLineDash([7,5]);
  ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(5,128);ctx.stroke();
  sheetTexture=new CanvasTexture(canvas);
  sheetTexture.wrapS=RepeatWrapping;
  sheetTexture.colorSpace=SRGBColorSpace;
  return sheetTexture;
}

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{ const p=clamp(x);return p*p*(3-2*p); };

class PaperRun {
  constructor(die,route,model) {
    this.rows=route.rows.map(row=>row.map(p=>new Vector3(...p)));
    this.width=route.width;
    this.root=new Group();
    this.root.name="Lucky Number Two • runaway toilet roll";
    this.axle=new Group();
    this.roll=model.clone();
    this.roll.material=model.material.clone();
    this.roll.material.transparent=true;
    this.roll.layers.mask=die.layers.mask;
    this.axle.add(this.roll);
    this.root.add(this.axle);

    const positions=[],normals=[],uv=[],indices=[];
    this.lengths=[0];
    this.angles=[0];
    const last=this.rows.length-1;
    for (let i=0;i<=last;i++) {
      const row=this.rows[i];
      if (i) {
        const step=row[2].distanceTo(this.rows[i-1][2]);
        const meanRadius=route.width*(.086-.026*(i-.5)/last);
        this.lengths.push(this.lengths[i-1]+step);
        this.angles.push(this.angles[i-1]+step/meanRadius);
      }
      const tangent=this.rows[Math.min(i+1,last)][2].clone().sub(this.rows[Math.max(i-1,0)][2]);
      const across=row[4].clone().sub(row[0]);
      const normal=tangent.cross(across).normalize();
      for (let j=0;j<5;j++) {
        const p=row[j].clone();
        // A curled, uneven loose end stays put as the new sheets unwind.
        p.addScaledVector(normal,Math.exp(-i*.5)*(.60+.72*Math.abs(j-2)));
        positions.push(p.x,p.y,p.z);normals.push(normal.x,normal.y,normal.z);
        uv.push(this.lengths[i]/(route.width*.218),j/4);
        const a=i*5+j;
        if (i<last && j<4) indices.push(a,a+5,a+6,a,a+6,a+1);
      }
    }
    this.source=Float32Array.from(positions);
    const geo=new BufferGeometry();
    geo.setAttribute("position",new Float32BufferAttribute(positions,3));
    geo.setAttribute("normal",new Float32BufferAttribute(normals,3));
    geo.setAttribute("uv",new Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeBoundingSphere();geo.setDrawRange(0,0);
    this.sheet=new Mesh(geo,new MeshStandardMaterial({map:tissue(),roughness:.88,
      metalness:0,side:DoubleSide,transparent:true,polygonOffset:true,polygonOffsetFactor:-1}));
    this.sheet.layers.mask=die.layers.mask;
    this.root.add(this.sheet);
    die.add(this.root);
    this.update(0);
  }

  update(t) {
    const advance=ease((t-.17)/1.48);
    const opacity=1-ease((t-1.96)/.40);
    const last=this.rows.length-1;
    const head=advance*last;
    const i=Math.min(last-1,Math.floor(head)), frac=head-i;
    const a=this.rows[i], b=this.rows[i+1];
    const geo=this.sheet.geometry;
    const pos=geo.attributes.position;
    pos.array.set(this.source);
    for (let j=0;j<15;j++) {
      const k=15*i+j;
      pos.array[k+15]=this.source[k]+frac*(this.source[k+15]-this.source[k]);
    }
    pos.needsUpdate=true;
    geo.setDrawRange(0,advance>0?(i+1)*24:0);

    const center=a[2].clone().lerp(b[2],frac);
    const axle=a[4].clone().lerp(b[4],frac).sub(a[0].clone().lerp(b[0],frac)).normalize();
    const outward=b[2].clone().sub(a[2]).cross(axle).normalize();
    const along=axle.clone().cross(outward);
    const radius=this.width*(.086-.026*advance);
    const reveal=ease(t/.17);
    this.axle.position.copy(center).addScaledVector(outward,radius*reveal+.22);
    this.axle.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(along,axle,outward));
    this.roll.scale.set(radius*reveal,this.width*.078*reveal,radius*reveal);
    this.roll.rotation.y=this.angles[i]+frac*(this.angles[i+1]-this.angles[i]);
    this.roll.material.opacity=this.sheet.material.opacity=opacity;
  }

  dispose() {
    this.root.removeFromParent();
    this.roll.material.dispose();
    this.sheet.geometry.dispose();
    this.sheet.material.dispose();
  }
}

export class PaperFumble extends DiceSFX {
  static id="TideglassLuckyPaper";
  static specialEffectName="Poop · On a Roll";

  async play() {
    const die=this.dicemesh;
    const route=die.material?.userData.luckyPaperRoute;
    if (!route || die.notation?.type!=="d20" || Number(die.forcedResult)!==1 || !die.parent) return false;
    let model;
    try { model=await loadRoll(); }
    catch (error) { console.warn("Lucky Number Two could not load its toilet roll.",error);return false; }
    if (!die.parent || this.destroyed) return false;
    this.paper=new PaperRun(die,route,model);
    this.started=performance.now();
  }

  render() {
    const t=(performance.now()-this.started)/1000;
    if (t>=2.36) return this.destroy();
    this.paper.update(t);
  }

  destroy() {
    this.paper?.dispose();this.paper=null;
    this.destroyed=true;
  }
}
