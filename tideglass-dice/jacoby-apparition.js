import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, Line,
  LineBasicMaterial, Matrix4, MeshBasicMaterial, ShaderMaterial, Vector3,
} from "../dice-so-nice/libs/three.module.min.js";

let handAsset;
export async function loadCastingHand() {
  handAsset ??= game.dice3d.DiceFactory.loaderGLTF.loadAsync("modules/tideglass-dice/effects/jacoby-hand.glb")
    .catch(error => { handAsset = undefined; throw error; });
  return (await handAsset).scene;
}

function spiritMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: { presence: { value: 0 } },
    vertexShader: `
      varying vec3 facing, eye;
      void main() {
        vec4 view = modelViewMatrix * vec4(position,1.0);
        facing = normalMatrix * normal; eye = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float presence;
      varying vec3 facing, eye;
      void main() {
        vec3 n = normalize(facing);
        vec3 v = isOrthographic ? vec3(0,0,1) : normalize(eye);
        float edge = pow(1.0 - clamp(dot(n,v),0.0,1.0),1.35);
        float light = max(dot(n,normalize(vec3(-.45,.68,.57))),0.0);
        vec3 violet = mix(vec3(.12,.022,.42),vec3(.55,.22,.92),light);
        vec3 color = mix(violet,vec3(.95,.74,1.0),edge);
        gl_FragColor = vec4(color, presence*(.77+.22*edge));
        #include <colorspace_fragment>
      }`,
  });
}

const ease = t => { t = Math.max(0,Math.min(1,t)); return t*t*(3-2*t); };

export class CastingHand {
  constructor(die, panel, asset) {
    const points=[0,1,2].map(i=>new Vector3().fromArray(panel.positions,i*3));
    const [u,v,u1,v1,u2,v2]=panel.uv;
    const e1=points[1].clone().sub(points[0]),e2=points[2].clone().sub(points[0]);
    const det=(u1-u)*(v2-v)-(u2-u)*(v1-v);
    const right=e1.clone().multiplyScalar(v2-v).addScaledVector(e2,v-v1).divideScalar(det);
    const down=e2.clone().multiplyScalar(u1-u).addScaledVector(e1,u-u2).divideScalar(det);
    const center=points[0].clone().add(points[1]).add(points[2]).divideScalar(3);
    const normal=down.clone().cross(right).normalize();
    this.root=new Group();
    this.root.name="Jacoby • casting from the palm seal";
    this.root.position.copy(center).addScaledVector(right,-7/512).addScaledVector(down,9/512);
    this.root.scale.setScalar(right.length());
    right.normalize();
    this.root.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right,normal.clone().cross(right),normal));
    this.hand=asset.clone(true);
    this.body=spiritMaterial();
    this.ink=new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false});
    this.hand.traverse(o=>{
      if (!o.isMesh) return;
      const markings=o.geometry.hasAttribute("color");
      o.material=markings ? this.ink : this.body;
      o.renderOrder=markings ? 5 : 4;
      o.layers.mask=die.layers.mask;
    });
    this.root.add(this.hand);
    this.threadMaterial=new LineBasicMaterial({color:0xcb8bff,blending:AdditiveBlending,
      transparent:true,depthWrite:false,toneMapped:false});
    this.threads=[];
    for(let i=0;i<3;i++){
      const g=new BufferGeometry();
      g.setAttribute("position",new Float32BufferAttribute(new Float32Array(19*3),3));
      const line=new Line(g,this.threadMaterial);
      line.frustumCulled=false;line.renderOrder=3;line.layers.mask=die.layers.mask;
      this.root.add(line);this.threads.push(line);
    }
    die.add(this.root);
  }

  update(t) {
    const rise=ease((t-.13)/.94), vanish=ease((t-1.55)/.62);
    const presence=ease((t-.08)/.32)*(1-vanish);
    // Keep the wrist tethered to the palm even when a die lands at an arbitrary yaw.
    this.hand.position.set(2/512+.042*rise,-86/512+.49*rise,
      .007+.72*rise+.055*vanish+.016*Math.sin((t-.9)*4)*rise);
    this.hand.rotation.set(.61*rise,-.18*rise,.08*rise);
    this.hand.scale.setScalar(.96+.91*rise+.04*vanish);
    this.body.uniforms.presence.value=presence;
    this.ink.opacity=presence;
    this.threadMaterial.opacity=.65*presence*rise;
    for(const [i,line] of this.threads.entries()){
      const attr=line.geometry.getAttribute("position");
      for(let j=0;j<attr.count;j++){
        const f=j/(attr.count-1),a=f*7.1-t*3+i*Math.PI*2/3;
        const radius=.031*Math.sin(f*Math.PI)*rise;
        const p=this.hand.position;
        attr.setXYZ(j,p.x*f+radius*Math.cos(a),p.y*f+radius*Math.sin(a),p.z*f);
      }
      attr.needsUpdate=true;
    }
  }

  dispose() {
    this.root.removeFromParent();
    for(const thread of this.threads) thread.geometry.dispose();
    this.threadMaterial.dispose();this.body.dispose();this.ink.dispose();
  }
}
