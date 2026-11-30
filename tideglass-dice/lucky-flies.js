import { Group, Matrix4, Vector3 } from "../dice-so-nice/libs/three.module.min.js";

let prototype;
export function loadLuckyFly() {
  prototype ??= game.dice3d.DiceFactory.loaderGLTF.loadAsync("modules/tideglass-dice/effects/lucky-fly.glb")
    .then(asset => asset.scene.children[0])
    .catch(error => { prototype = undefined; throw error; });
  return prototype;
}

export class LuckyFlies {
  constructor(die, panel, model) {
    const [a,b,c] = [0,3,6].map(i => new Vector3().fromArray(panel.positions,i));
    const e1 = b.clone().sub(a), e2 = c.clone().sub(a);
    const normal = e1.clone().cross(e2).normalize();
    const [u,v,u1,v1,u2,v2] = panel.uv;
    const det = (u1-u)*(v2-v) - (u2-u)*(v1-v);
    const right = e1.clone().multiplyScalar(v2-v).addScaledVector(e2,v-v1).divideScalar(det);
    this.width = right.length();
    right.normalize();
    this.root = new Group();
    this.root.name = "Lucky Number Two • buzzing flies";
    this.root.position.copy(a).add(b).add(c).divideScalar(3);
    this.root.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right,normal.clone().cross(right),normal));
    this.flies = [0,1,2].map(() => {
      // Three.js clones morph weights per mesh and shares the read-only GLB resources.
      const fly = model.clone();
      fly.layers.mask = die.layers.mask;
      this.root.add(fly);
      return fly;
    });
    die.add(this.root);
    this.update(0,0);
  }

  update(t, hop) {
    for (const [i,fly] of this.flies.entries()) {
      const speed = [7.8,-8.5,9.6][i];
      const phase = speed*t + i*2.11 + .27;
      const radius = this.width * (.27 + .022*i + .018*Math.sin(13*t+i));
      const z = 26*hop + 8 + 3.2*i + 3.7*Math.sin(phase*2+i);
      fly.position.set(radius*Math.cos(phase), radius*.83*Math.sin(phase)+3*hop, z);
      fly.rotation.set(.20*Math.cos(phase*2),-.18*Math.sin(phase+i),
        Math.atan2(.83*speed*Math.cos(phase),-speed*Math.sin(phase)),"ZYX");
      const appear = Math.max(0,Math.min(1,(t-.018*i)/.11,(1.15-t)/.14));
      fly.scale.setScalar((1.85-.19*i)*appear);
      fly.morphTargetInfluences[fly.morphTargetDictionary.Flutter] = .5+.5*Math.sin(2*Math.PI*(12.5+i)*t+i);
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.root.clear();
  }
}
