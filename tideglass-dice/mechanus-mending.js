import {
  AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial, Vector3,
} from "../dice-so-nice/libs/three.module.min.js";

// The single-mesh preset keeps its usual material and physics shape. Only the
// rolled instance needs separate draw calls while its brass gear is moving.
export class ShieldGear {
  constructor(die, panel) {
    this.die = die;
    this.original = die.geometry;
    const mask = this.original.getAttribute("_mending_gear");
    const indices = this.original.index.array;
    const stationary = [], rotating = [];
    for (let i = 0; i < indices.length; i += 3) {
      const group = mask.getX(indices[i]) > .5 ? rotating : stationary;
      group.push(indices[i], indices[i + 1], indices[i + 2]);
    }
    this.fixed = this.original.clone().setIndex(stationary);
    const moving = this.original.clone().setIndex(rotating);
    this.rotor = new Mesh(moving, die.material);
    this.rotor.name = "Aegis brass gear";
    this.rotor.castShadow = die.castShadow;
    this.rotor.receiveShadow = die.receiveShadow;
    this.rotor.layers.mask = die.layers.mask;
    die.geometry = this.fixed;
    die.add(this.rotor);
    const [a,b,c] = [0,3,6].map(i => new Vector3().fromArray(panel.positions, i));
    this.center = a.clone().add(b).add(c).multiplyScalar(1/3);
    this.axis = b.sub(a).cross(c.sub(a)).normalize();
  }

  update(t) {
    const phase = Math.max(0, Math.min(1, (t - .06) / 1.55));
    const turns = phase * phase * (3 - 2 * phase);
    this.rotor.material = this.die.material;
    this.rotor.quaternion.setFromAxisAngle(this.axis, -2 * Math.PI * turns);
    this.rotor.position.copy(this.center).applyQuaternion(this.rotor.quaternion).negate().add(this.center);
  }

  dispose() {
    this.rotor.removeFromParent();
    if (this.die.geometry === this.fixed) this.die.geometry = this.original;
    this.fixed.dispose();
    this.rotor.geometry.dispose();
  }
}

export function healingWave(die, desk) {
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 disk;
      void main() {
        disk = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 disk;
      uniform float time;
      float band(float offset, float width) {
        float x = offset / width;
        return exp(-x*x);
      }
      void main() {
        float r = length(disk);
        float travel = clamp((time - 0.12) / 1.85, 0.0, 1.0);
        float front = 0.035 + 0.89 * (1.0 - pow(1.0 - travel, 1.55));
        float edge = r - front;
        float mint = 0.8 * band(edge, 0.019) + 0.28 * band(edge + 0.043, 0.082);
        float echo = smoothstep(0.20, 0.45, travel) * band(edge + 0.145, 0.011);
        float spokes = pow(max(0.0, cos(12.0 * atan(disk.y, disk.x + 0.00001))), 14.0);
        float gold = echo * (0.20 + 0.8 * spokes);
        float opacity = (mint + gold) * smoothstep(0.0, 0.13, travel)
                       * (1.0 - smoothstep(1.24, 2.08, time)) * (1.0 - smoothstep(0.95, 1.0, r));
        if (opacity < 0.002) discard;
        vec3 tint = mix(vec3(0.30, 1.0, 0.79), vec3(1.0, 0.78, 0.38), gold / max(mint + gold, 0.001));
        gl_FragColor = vec4(tint, opacity);
      }`,
  });
  const wave = new Mesh(new PlaneGeometry(2,2), material);
  wave.name = "Aegis healing wave";
  wave.raycast = () => {};
  wave.layers.mask = die.layers.mask;
  wave.layers.enable(1);
  wave.renderOrder = 1;
  desk.worldToLocal(die.getWorldPosition(wave.position));
  const deskScale = desk.getWorldScale(new Vector3());
  if (!die.geometry.boundingSphere) die.geometry.computeBoundingSphere();
  const radius = 2.55 * die.geometry.boundingSphere.radius * die.matrixWorld.getMaxScaleOnAxis();
  wave.position.z = .4 / deskScale.z;
  wave.scale.set(radius / deskScale.x, radius / deskScale.y, 1);
  desk.add(wave);
  return wave;
}
