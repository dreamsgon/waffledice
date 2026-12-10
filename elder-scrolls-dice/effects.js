import { DiceSFX } from "../dice-so-nice/api.js";
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Group, Line, LineBasicMaterial,
  Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, Shape, ShapeGeometry,
  TorusGeometry, Vector2, Vector3, TextureLoader, SRGBColorSpace } from "../dice-so-nice/libs/three.module.min.js";
import { emblems } from "./themes.js";

const smooth = value => { const t = Math.max(0, Math.min(1, value)); return t*t*(3-2*t); };
function material(color, additive = false) {
  return new MeshBasicMaterial({color,transparent:true,depthWrite:false,side:DoubleSide,
    toneMapped:false,...(additive?{blending:AdditiveBlending}:{})});
}
function shape(points, color, size = 1) {
  return new Mesh(new ShapeGeometry(new Shape(points.map(([x,y])=>new Vector2(x*size,-y*size)))),material(color));
}
function line(points,color) {
  return new Line(new BufferGeometry().setFromPoints(points.map(p=>new Vector3(...p))),
    new LineBasicMaterial({color,transparent:true,depthWrite:false,toneMapped:false,blending:AdditiveBlending}));
}
const emblemLoads = new Map(), emblemTextures = new Map();
function loadEmblem(id) {
  if (!emblemLoads.has(id)) emblemLoads.set(id,
    new TextureLoader().loadAsync(`modules/elder-scrolls-dice/badges/${id}.png`).then(texture => {
      texture.colorSpace=SRGBColorSpace;emblemTextures.set(id,texture);return texture;
    }).catch(error=>{emblemLoads.delete(id);throw error;}));
  return emblemLoads.get(id);
}
function crest(theme, size = 80) {
  const group = new Group();
  const mat=material("#ffffff");mat.map=emblemTextures.get(theme.id);mat.alphaTest=.02;
  group.add(new Mesh(new PlaneGeometry(size*2,size*2),mat));return group;
}
function opacity(root,value) { root.traverse(o=>{if(o.material)o.material.opacity=value;}); }

class TamrielEffect extends DiceSFX {
  static duration = 2.8;
  async play() {
    const die = this.dicemesh;
    if (this.destroyed || !die.parent || die.notation?.type !== "d20" || Number(die.forcedResult) !== 20 ||
        die.userData.system !== this.constructor.system) return false;
    const frame = die.material?.userData.elderScrollsFrame;
    if (!frame) return false;
    try { await loadEmblem(this.constructor.theme.id); }
    catch(error) { console.warn("Elder Scrolls dice could not load their emblem.",error);return false; }
    if (this.destroyed || !die.parent) return false;
    this.theme = this.constructor.theme;
    this.root = new Group(); this.root.name = this.constructor.specialEffectName;
    // DSN's objectContainer already converts the entire model hierarchy to
    // table units. This child stays in the GLB's own coordinate space.
    this.root.position.fromArray(frame.origin);
    this.root.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(
      new Vector3().fromArray(frame.right),new Vector3().fromArray(frame.up),new Vector3().fromArray(frame.normal)));
    this.root.scale.setScalar(frame.pixelScale);
    this.build();
    this.root.traverse(o=>{o.layers.mask=die.layers.mask;o.raycast=()=>{};});
    die.add(this.root);
    this.started = performance.now(); this.update(0);
    return true;
  }
  build() {}
  update() {}
  render() {
    if (!this.root || this.destroyed) return;
    const t=(performance.now()-this.started)/1000;
    if(t>=this.constructor.duration || !this.dicemesh.parent) return this.destroy();
    this.update(t);
  }
  fade(t) { return smooth(t/.24)*(1-smooth((t-1.90)/.85)); }
  addCrest(size=68) { this.badge=crest(this.theme,size);this.root.add(this.badge);return this.badge; }
  addRing(radius,color=this.theme.glow) {
    const ring = new Mesh(new TorusGeometry(radius,1.7,5,72),material(color,true));
    this.root.add(ring);return ring;
  }
  sparks(count=24,color=this.theme.glow) {
    return Array.from({length:count},(_,i)=>{
      const spark=shape([[0,-8],[2,0],[0,8],[-2,0]],i%3===0?this.theme.ink:color);
      this.root.add(spark);return spark;
    });
  }
  destroy() {
    if (this.root) {
      this.root.removeFromParent();
      const geometries=new Set(),materials=new Set();
      this.root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
      geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
      this.root=null;
    }
    this.destroyed=true;
  }
}

class ButterflySwarm extends TamrielEffect {
  build() {
    this.butterflies=Array.from({length:11},(_,i)=>{
      const butterfly=new Group(),left=new Group(),right=new Group();
      const colors=["#302030",this.theme.edge,this.theme.ink,"#d68cf5","#a076e7"];
      for(const [points,swatch] of emblems.butterfly) {
        const panel=shape(points,colors[swatch],39+i%3*6);
        const mean=points.reduce((s,p)=>s+p[0],0)/points.length;
        (mean>0.07?right:mean<-.07?left:butterfly).add(panel);
        panel.position.z=swatch*.13;
      }
      butterfly.add(left,right);this.root.add(butterfly);
      return {butterfly,left,right};
    });
    this.dust=this.sparks(19,"#ecc38a");
  }
  update(t) {
    const fade=this.fade(t),rise=smooth(t/.8);
    this.butterflies.forEach(({butterfly,left,right},i)=>{
      const a=i*2.399+t*(.55+i*.047),r=40+rise*(225+i*22);
      butterfly.position.set(Math.cos(a)*r,Math.sin(a)*r*.72,12+rise*(80+i*23)+Math.sin(t*4+i)*22);
      butterfly.rotation.set(.25*Math.sin(t*2+i),.20*Math.cos(t*2+i),a+Math.PI/2);
      const flap=.95*Math.sin(t*(18+i*.3)+i);
      left.rotation.y=flap;right.rotation.y=-flap;
      butterfly.scale.setScalar(.4+.6*smooth((t-i*.022)/.5));opacity(butterfly,fade);
    });
    this.dust.forEach((spark,i)=>{
      const a=i*2.4+t*.4,r=40+120*rise;
      spark.position.set(r*Math.cos(a),r*Math.sin(a),20+((i*19+t*45)%170));
      spark.scale.setScalar(.15+.25*Math.sin(t*4+i)**2);spark.material.opacity=fade*.7;
    });
  }
}

class Eruption extends TamrielEffect {
  build() { this.addCrest(60);this.embers=this.sparks(32);this.ring=this.addRing(72); }
  update(t) {
    const fade=this.fade(t),rise=smooth(t/.65);
    this.badge.position.z=15+85*rise;this.badge.rotation.z=.06*Math.sin(t*5);opacity(this.badge,fade);
    this.ring.scale.setScalar(.3+2.7*smooth(t/1.6));this.ring.material.opacity=fade*(1-smooth(t/2.2));
    this.embers.forEach((spark,i)=>{
      const a=i*2.4,phase=(t*.72+i*.091)%1,r=(30+i%7*15)*(1+phase*.4);
      spark.position.set(Math.cos(a)*r,Math.sin(a)*r,10+phase*230);
      spark.scale.set(.7+Math.sin(i)**2,2+3*Math.sin(i*3)**2,1);
      spark.rotation.z=.25*Math.sin(i+t*6);spark.material.opacity=fade*(1-phase)*.9;
    });
  }
}

class OblivionGate extends TamrielEffect {
  build() {
    this.gate=new Group();this.root.add(this.gate);
    this.arch=crest(this.theme,95);this.gate.add(this.arch);
    this.portal=new Mesh(new RingGeometry(0,1,64),material("#ff3813",true));
    this.portal.scale.set(32,59,1);this.portal.position.z=-2;this.gate.add(this.portal);
    this.ripples=Array.from({length:4},()=>{
      const ring=new Mesh(new TorusGeometry(1,.035,4,64),material("#ffa13c",true));this.gate.add(ring);return ring;
    });
    this.embers=this.sparks(20);
  }
  update(t) {
    const fade=this.fade(t),open=smooth(t/.7);
    this.gate.position.set(0,24,15+106*open);this.gate.rotation.x=-.45;
    this.gate.scale.setScalar(.10+.90*open);opacity(this.arch,fade);
    this.portal.material.opacity=fade*(.38+.12*Math.sin(t*13));
    this.ripples.forEach((r,i)=>{
      const p=(t*.8+i*.25)%1;r.scale.set(32*p,59*p,1);r.position.z=.3+i*.2;r.material.opacity=fade*(1-p)*.65;
    });
    this.embers.forEach((e,i)=>{
      const p=(t*.6+i*.071)%1;e.position.set(Math.sin(i*3)*100,Math.cos(i*4)*70,25+190*p);
      e.material.opacity=fade*(1-p);e.scale.setScalar(.7);
    });
  }
}

class WingedDragon extends TamrielEffect {
  build() {
    this.dragon=crest(this.theme,96);this.root.add(this.dragon);
    this.embers=this.sparks(24);this.halo=this.addRing(85,this.theme.edge);
  }
  update(t) {
    const fade=this.fade(t),rise=smooth(t/.8);
    this.dragon.position.set(0,20*rise,10+125*rise);this.dragon.rotation.z=.07*Math.sin(t*3);
    this.dragon.scale.setScalar(.25+.95*rise);
    this.dragon.rotation.y=.13*Math.sin(t*4);opacity(this.dragon,fade);
    this.halo.rotation.z=t*.5;this.halo.scale.setScalar(.3+1.3*rise);this.halo.material.opacity=fade*.5;
    this.embers.forEach((e,i)=>{
      const a=i*2.4+t*.5,p=(i*.067+t*.5)%1,r=60+120*p;
      if(this.theme.id==='dragons')e.position.set(Math.sin(i*3)*30*p,-35-170*p,110+30*rise-80*p);
      else e.position.set(Math.cos(a)*r,Math.sin(a)*r,20+60*Math.sin(p*Math.PI));
      e.scale.setScalar(.3+.7*(1-p));e.material.opacity=fade*(1-p);
    });
  }
}

class NorthernStorm extends TamrielEffect {
  build() {
    this.addCrest(62);this.bolts=[];this.snow=this.sparks(26,"#e4f6ff");
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5,points=[];
      for(let k=0;k<7;k++)points.push([Math.cos(a)*(75+(k%2)*20),Math.sin(a)*(75+(k%2)*20),20+k*28]);
      const bolt=line(points,"#a8dcff");this.root.add(bolt);this.bolts.push(bolt);
    }
  }
  update(t) {
    const fade=this.fade(t);this.badge.position.z=10+87*smooth(t/.75);opacity(this.badge,fade);
    this.bolts.forEach((b,i)=>{b.material.opacity=fade*Math.max(0,Math.sin(t*17+i*3))**5;});
    this.snow.forEach((p,i)=>{
      const a=i*2.4+t*.3,r=50+i*5;p.position.set(Math.cos(a)*r,Math.sin(a)*r,210-(t*65+i*17)%200);
      p.rotation.z=t+i;p.scale.setScalar(.2+i%3*.12);p.material.opacity=fade*.85;
    });
  }
}

class MoonAndStar extends TamrielEffect {
  build() { this.addCrest(88);this.halo=this.addRing(114);this.stars=this.sparks(18,this.theme.ink); }
  update(t) {
    const fade=this.fade(t),rise=smooth(t/.85);
    this.badge.position.z=14+100*rise;this.badge.rotation.z=.12*Math.sin(t*2);opacity(this.badge,fade);
    this.halo.position.z=10+75*rise;this.halo.rotation.set(.35,0,t*.35);this.halo.material.opacity=fade*.65;
    this.stars.forEach((p,i)=>{
      const a=i*2.4+t*.6,r=70+i%5*17;
      p.position.set(Math.cos(a)*r,Math.sin(a)*r,30+60*rise+Math.sin(a)*24);
      p.rotation.z=a;p.scale.setScalar(.25+.3*Math.sin(i+t*3)**2);p.material.opacity=fade;
    });
  }
}

class ColdharbourChains extends TamrielEffect {
  build() {
    this.addCrest(65);this.chains=[];
    for(let i=0;i<6;i++){
      const chain=new Group();this.root.add(chain);this.chains.push(chain);
      for(let j=0;j<12;j++){
        const link=new Mesh(new TorusGeometry(6,1.65,5,12),material(j%3?this.theme.edge:this.theme.glow));
        link.scale.y=1.5;link.rotation.y=j%2*Math.PI/2;chain.add(link);
      }
    }
  }
  update(t) {
    const fade=this.fade(t),rise=smooth(t/.85);
    this.badge.position.z=15+112*rise;opacity(this.badge,fade);
    this.chains.forEach((chain,i)=>{
      const a=i*Math.PI/3+t*.28;
      chain.children.forEach((link,j)=>{
        const u=j/11,r=42+(1-u)*120;
        link.position.set(Math.cos(a+u*.65)*r,Math.sin(a+u*.65)*r,5+rise*(u*145)+Math.sin(t*4+i+u*4)*6);
        link.rotation.z=a+Math.PI/2+u*.65;link.material.opacity=fade;
      });
    });
  }
}

class VoiceOfTheNorth extends TamrielEffect {
  build() { this.addCrest(58);this.waves=Array.from({length:3},()=>this.addRing(55));this.shards=this.sparks(18,"#d3f6ff"); }
  update(t) {
    const fade=this.fade(t);this.badge.position.z=15+70*smooth(t/.55);opacity(this.badge,fade);
    this.waves.forEach((r,i)=>{
      const age=Math.max(0,t-i*.26);r.position.z=15+55*age;r.scale.setScalar(.12+age*2.4);
      r.material.opacity=t<i*.26?0:fade*Math.exp(-age*1.3);
    });
    this.shards.forEach((s,i)=>{
      const a=i*2.4,r=30+155*smooth(t/1.1);s.position.set(Math.cos(a)*r,Math.sin(a)*r,15+80*Math.sin(Math.min(1,t/2)*Math.PI));
      s.rotation.z=a;s.scale.set(.7,2,1);s.material.opacity=fade*.8;
    });
  }
}

class DovahRoar extends TamrielEffect {
  build() {
    this.addCrest(100);this.flames=this.sparks(30);
    this.rings=Array.from({length:5},()=>this.addRing(10));
    this.rings.forEach(r=>{r.rotation.x=Math.PI/2;});
  }
  update(t) {
    const fade=this.fade(t),rise=smooth(t/.65);
    this.badge.position.set(0,15,14+132*rise);
    this.badge.rotation.x=-.10-.12*Math.sin(t*3);opacity(this.badge,fade);
    this.flames.forEach((flame,i)=>{
      const p=(t*1.3+i*.071)%1;
      const spread=12+49*p;
      flame.position.set(Math.sin(i*2.4)*spread,-15-260*p,110*rise+22*Math.cos(i)*p);
      flame.rotation.z=.15*Math.sin(i+t*9);
      flame.rotation.x=.20*Math.sin(i);flame.rotation.y=.30*Math.cos(t*3+i);
      flame.scale.set(.8+1.1*p,3.0+4*p,1);flame.material.color.set(i%3?'#ff792c':'#ffe7a3');
      flame.material.opacity=fade*(1-p)*.9;
    });
    this.rings.forEach((ring,i)=>{
      const p=(t*.9+i*.2)%1;ring.position.set(0,-25-240*p,110*rise);
      ring.scale.setScalar(.7+p*3.3);ring.material.opacity=fade*(1-p)*.7;
    });
  }
}

const classes = {dagon:Eruption,sheogorath:ButterflySwarm,oblivion:OblivionGate,
  "imperial-red":WingedDragon,stormcloak:NorthernStorm,morrowind:MoonAndStar,
  "molag-bal":ColdharbourChains,"skyrim-nord":VoiceOfTheNorth,dragons:DovahRoar};

export function makeEffect(theme) {
  return class extends classes[theme.id] {
    static id = `Tamriel_${theme.id}`;
    static system = `tes-${theme.id}`;
    static theme = theme;
    static specialEffectName = `Elder Scrolls · ${theme.effect}`;
  };
}
