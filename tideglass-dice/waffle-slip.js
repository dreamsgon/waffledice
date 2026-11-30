import { DiceSFX } from "../dice-so-nice/api.js";
import {
  Group, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3,
} from "../dice-so-nice/libs/three.module.min.js";

let patAsset;
function loadPat() {
  patAsset ??= game.dice3d.DiceFactory.loaderGLTF.loadAsync("modules/tideglass-dice/effects/waffle-pat.glb")
    .then(asset => asset.scene.children[0])
    .catch(error => { patAsset=undefined; throw error; });
  return patAsset;
}

function smooth(value) {
  const x=Math.max(0,Math.min(1,value));
  return x*x*(3-2*x);
}

function maplePool() {
  const material=new ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{opacity:{value:1},impact:{value:-1}},
    vertexShader:`
      varying vec2 disk;
      void main() {
        disk=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 disk;
      uniform float opacity,impact;
      void main() {
        float a=atan(disk.y,disk.x+.00001);
        float edge=.81+.068*sin(3.*a+.8)+.044*cos(5.*a+.3)+.022*sin(7.*a);
        float r=length(disk), inset=edge-r;
        float alpha=smoothstep(0.,.025,inset)*opacity;
        if(alpha<.002) discard;
        vec3 maple=mix(vec3(.28,.053,.009),vec3(.60,.17,.018),
                       clamp(.43+.36*disk.x-.29*disk.y,0.,1.));
        maple=mix(vec3(.15,.035,.009),maple,smoothstep(.006,.075,inset));
        float rim=(inset-.075)/.025;
        float glint=exp(-rim*rim);
        maple+=vec3(.82,.51,.21)*glint*(.13+.87*pow(max(0.,cos(a-2.45)),5.));
        float inner=(inset-.19)/.024;
        maple+=vec3(.61,.38,.16)*exp(-inner*inner)*pow(max(0.,cos(a-2.84)),36.);
        float front=(r-(.15+.57*impact))/.032;
        float wave=exp(-front*front)*
                   (1.-smoothstep(.45,1.,impact))*step(0.,impact);
        maple+=vec3(.49,.22,.065)*wave*smoothstep(.02,.10,inset);
        gl_FragColor=vec4(maple,alpha);
        #include <colorspace_fragment>
      }`
  });
  return new Mesh(new PlaneGeometry(2,2),material);
}

const skidEnd=1.06, landing=1.53, finish=2.68;

export class ButterSlip extends DiceSFX {
  static id="TideglassButterSlip";
  static specialEffectName="Waffle · Butter Fingers";

  async play() {
    const die=this.dicemesh, desk=this.box.desk, route=die.material?.userData.mapleSlide;
    if (!desk || !route || !die.parent || die.notation?.type!=="d20" || Number(die.forcedResult)!==1) return false;
    let model;
    try { model=await loadPat(); }
    catch (error) { console.warn("Waffle could not load its butter pat.",error);return false; }
    if (!die.parent || this.destroyed) return false;

    const onDesk=point => desk.worldToLocal(die.localToWorld(new Vector3(...point)));
    this.start=onDesk(route.start);
    const center=onDesk([0,0,0]);
    const paths=route.paths.map(path=>path.map(onDesk));
    // Pick the lip facing into the tray so an edge roll still has room for syrup.
    const inward=new Vector3(-center.x,-center.y,0);
    if (inward.lengthSq()<1) inward.set(1,-.4,0);
    const towardTray=path=>path[0].clone().sub(this.start).dot(inward);
    paths.sort((a,b)=>towardTray(b)-towardTray(a));
    [this.lip,this.launch]=paths[0];
    this.direction=this.launch.clone().sub(this.start).setZ(0).normalize();
    this.heading=Math.atan2(this.direction.y,this.direction.x);
    this.size=this.start.distanceTo(center)/.81;
    this.target=center.clone().addScaledVector(this.direction,1.42*this.size);
    this.target.z=.016*this.size;
    this.root=new Group();
    desk.add(this.root);

    this.pat=model.clone();
    this.pat.material=model.material.clone();
    this.pat.material.transparent=true;
    this.pat.rotation.order="ZYX";
    this.pool=maplePool();
    this.pool.position.copy(this.target);
    this.pool.position.z*=.48;
    this.pool.rotation.z=this.heading-.28;
    this.root.add(this.pool,this.pat);
    this.dropGeometry=new SphereGeometry(1,10,7);
    this.dropMaterial=new MeshStandardMaterial({color:0xc46718,roughness:.23});
    this.drops=Array.from({length:3},()=>{
      const drop=new Mesh(this.dropGeometry,this.dropMaterial);
      this.root.add(drop);
      return drop;
    });
    this.root.traverse(node=>{node.layers.mask=die.layers.mask;node.raycast=()=>{};});
    this.started=performance.now();
    this.update(0);
  }

  update(t) {
    const size=this.size, pat=this.pat;
    let pitch,twist,squash=0;
    if (t<skidEnd) {
      const v=Math.max(0,(t-.18)/(skidEnd-.18));
      const travel=v*v;
      if (travel<.5) pat.position.lerpVectors(this.start,this.lip,travel*2);
      else pat.position.lerpVectors(this.lip,this.launch,travel*2-1);
      pitch=.60*smooth((travel-.38)/.40);
      twist=.20*Math.sin(travel*5)-.15;
    } else if (t<landing) {
      const u=(t-skidEnd)/(landing-skidEnd);
      pat.position.lerpVectors(this.launch,this.target,u);
      pat.position.z=this.launch.z+(this.target.z-this.launch.z)*(.22*u+.78*u*u);
      pitch=.60*(1-u)+.74*Math.sin(Math.PI*u);
      twist=-.34+.76*u;
    } else {
      const u=(t-landing)/.38;
      pat.position.copy(this.target);
      const recoil=Math.exp(-u*5);
      squash=recoil*Math.cos(u*8)*.36;
      pitch=-.16*recoil*Math.sin(8*u);
      twist=.42;
    }
    // Pivot at the underside. The downhill corner clears the iron as the pat tips.
    pat.position.z+=Math.abs(Math.sin(pitch))*size*.17;
    pat.rotation.set(0,pitch,this.heading+twist,"ZYX");
    const reveal=smooth(t/.17), fade=1-smooth((t-2.12)/(finish-2.12));
    pat.scale.set(1+squash*.27,1+squash*.32,1-squash).multiplyScalar(size*.17*reveal);
    pat.material.opacity=fade;
    const poolSize=size*.47*(.74+.26*smooth(t/.34));
    this.pool.scale.set(poolSize,poolSize*.74,1);
    this.pool.material.uniforms.opacity.value=fade*smooth(t/.25);
    this.pool.material.uniforms.impact.value=t<landing?-1:Math.min(1,(t-landing)/.48);
    this.drops.forEach((drop,i)=>{
      const u=(t-landing)/(.29+i*.045);
      drop.visible=u>0 && u<1;
      if (!drop.visible) return;
      const a=this.heading+1+i*2.24, d=size*(.13+.24*u);
      drop.position.set(this.target.x+Math.cos(a)*d,this.target.y+Math.sin(a)*d,
                        this.target.z+size*(.16+i*.025)*4*u*(1-u));
      const r=size*(.026+i*.004)*Math.sin(Math.PI*u)**.55;
      drop.scale.set(r,r,r*1.55);
    });
  }

  render() {
    const t=(performance.now()-this.started)/1000;
    if (t>=finish) return this.destroy();
    this.update(t);
  }

  destroy() {
    this.root?.removeFromParent();
    this.pat?.material.dispose();
    this.pool?.geometry.dispose();
    this.pool?.material.dispose();
    this.dropGeometry?.dispose();
    this.dropMaterial?.dispose();
    this.destroyed=true;
  }
}
