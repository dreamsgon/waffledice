import { DiceSFX, DiceSystem } from "../dice-so-nice/api.js";
import { CastingHand, loadCastingHand } from "./jacoby-apparition.js";
import { ShieldGear, healingWave } from "./mechanus-mending.js";
import { LuckyFlies, loadLuckyFly } from "./lucky-flies.js";
import { PaperFumble } from "./lucky-paper.js";
import { ButterSlip } from "./waffle-slip.js";
import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, Mesh,
  MeshBasicMaterial, TextureLoader,
} from "../dice-so-nice/libs/three.module.min.js";

class CrestEffect extends DiceSFX {
  async play() {
    const die = this.dicemesh;
    const effect = this.constructor;
    const panel = die.material?.userData[effect.panelKey];
    if (!panel || die.notation?.type !== "d20" || Number(die.forcedResult) !== 20) return false;

    effect.texture ??= new TextureLoader().loadAsync("modules/tideglass-dice/faces/" + effect.image);
    let texture;
    try {
      texture = await effect.texture;
    } catch (error) {
      effect.texture = null;
      console.warn(effect.specialEffectName + " could not load its texture.", error);
      return false;
    }
    if (!die.parent) return false;
    texture.flipY = false; // The overlay uses the same top-left UV convention as its glTF panel.
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(panel.positions, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(panel.uv, 2));
    const material = new MeshBasicMaterial({
      map: texture, transparent: true, blending: AdditiveBlending, depthWrite: false,
      toneMapped: false,
    });
    this.strike = new Mesh(geometry, material);
    this.strike.layers.mask = die.layers.mask;
    this.strike.name = effect.specialEffectName;
    this.strike.renderOrder = 2;
    die.add(this.strike);
    this.panel = panel;
    this.started = performance.now();
    this.render();
  }

  render() {
    const t = (performance.now() - this.started) / 1000;
    if (t >= this.constructor.duration) return this.destroy();
    this.strike.material.opacity = this.intensity(t);
  }

  intensity(t) {
    // A fast return stroke followed by a longer, fainter afterglow.
    const leader = 1.35 * Math.min(1, t / .035) * Math.exp(-Math.max(0, t - .035) / .105);
    const returnStroke = t < .255 ? 0 :
      .92 * Math.min(1, (t - .255) / .035) * Math.exp(-Math.max(0, t - .29) / .16);
    return leader + returnStroke;
  }

  setAtlasFrame(frame, columns, rows) {
    if (frame === this.frame) return;
    const uv = this.strike.geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (frame % columns + this.panel.uv[i*2]) / columns,
        (Math.floor(frame / columns) + this.panel.uv[i*2+1]) / rows);
    }
    uv.needsUpdate = true;
    this.frame = frame;
  }

  destroy() {
    if (this.strike) {
      this.strike.removeFromParent();
      this.strike.geometry.dispose();
      this.strike.material.dispose();
      this.strike = null;
    }
    this.destroyed = true;
  }
}

class StormOakStrike extends CrestEffect {
  static id = "TideglassOrminStormOak";
  static specialEffectName = "Ormin · Call Lightning";
  static panelKey = "orminStormPanel";
  static image = "ormin-strike.png";
  static duration = .95;
}

class LevinaStrike extends CrestEffect {
  static id = "TideglassLevinaStrike";
  static specialEffectName = "Levina · Sapphire Strike";
  static panelKey = "levinaBoltPanel";
  static image = "levina-strike.png";
  static duration = .92;

  intensity(t) {
    const stroke = Math.min(1, t / .045) * Math.exp(-Math.max(0, t - .045) / .125);
    const echo = t < .27 ? 0 : Math.min(1, (t - .27) / .05) * Math.exp(-Math.max(0, t - .32) / .13);
    return 1.55 * stroke + .72 * echo;
  }
}

class FiredrakeFlare extends CrestEffect {
  static id = "TideglassFiredrakeFlare";
  static specialEffectName = "Firedrake · Dragonfire";
  static panelKey = "firedrakeFlamePanel";
  static image = "firedrake-flare.png";
  static duration = 1.28;

  intensity(t) {
    const phase = t / FiredrakeFlare.duration;
    const frame = Math.min(31, Math.floor(phase * 32));
    this.setAtlasFrame(frame, 8, 4);
    return 1.5 * Math.min(1, phase / .16) * (1 - phase ** 1.8) * (.94 + .06 * Math.sin(t * 20));
  }
}

class PsionicHand extends CrestEffect {
  static id = "TideglassJacobyHand";
  static specialEffectName = "Dr. Jacoby · Cast Arcane Hand";
  static panelKey = "jacobyHandPanel";
  static image = "jacoby-pulse.png";
  static duration = 2.2;

  async play() {
    const die=this.dicemesh;
    if (!die.material?.userData.jacobyHandPanel || die.notation?.type!=="d20" || Number(die.forcedResult)!==20) return false;
    let asset;
    try { asset=await loadCastingHand(); }
    catch(error) { console.warn("Jacoby's casting hand could not load.",error); }
    if (await super.play()===false) return false;
    if (asset) {
      this.apparition=new CastingHand(die,this.panel,asset);
      this.apparition.update(0);
    }
  }

  intensity(t) {
    this.apparition?.update(t);
    this.setAtlasFrame(Math.min(15, Math.floor(t * 16)), 4, 4);
    return 1.25 * Math.min(1, t / .12) * Math.max(0,1-t*t);
  }

  destroy() {
    this.apparition?.dispose();
    this.apparition=null;
    super.destroy();
  }
}

class MendingLight extends CrestEffect {
  static id = "TideglassMechanusMending";
  static specialEffectName = "Mechanus · Mending Light";
  static panelKey = "mechanusShieldPanel";
  static image = "mechanus-heal.png";
  static duration = 2.1;

  async play() {
    if (await super.play() === false) return false;
    if (this.dicemesh.geometry.hasAttribute("_mending_gear"))
      this.gear = new ShieldGear(this.dicemesh, this.panel);
    if (this.box.desk) this.wave = healingWave(this.dicemesh, this.box.desk);
  }

  intensity(t) {
    this.gear?.update(t);
    if (this.wave) this.wave.material.uniforms.time.value = t;
    const phase = Math.min(1, t / 1.4);
    this.setAtlasFrame(Math.min(15, Math.floor(phase * 16)), 4, 4);
    return 1.4 * Math.min(1, phase / .17) * (1 - phase ** 2);
  }

  destroy() {
    this.gear?.dispose();
    this.gear = null;
    if (this.wave) {
      this.wave.removeFromParent();
      this.wave.geometry.dispose();
      this.wave.material.dispose();
      this.wave = null;
    }
    super.destroy();
  }
}

class AbyssalReach extends DiceSFX {
  static id = "TideglassGrahamReach";
  static specialEffectName = "Graham · Abyssal Reach";

  async play() {
    const die = this.dicemesh;
    const keys = die.morphTargetDictionary;
    if (die.notation?.type !== "d20" || Number(die.forcedResult) !== 20 ||
        keys?.Breach == null || keys.Beckon == null || !die.parent) return false;
    this.reach = keys.Breach;
    this.curl = keys.Beckon;
    this.weights = die.morphTargetInfluences;
    this.original = [this.weights[this.reach], this.weights[this.curl]];
    this.started = performance.now();
  }

  render() {
    const t = (performance.now() - this.started) / 1000;
    if (t >= 2.45) return this.destroy();
    const smooth = x => x * x * (3 - 2 * x);
    const envelope = smooth(Math.min(1, t / .63)) * smooth(Math.min(1, (2.45 - t) / .83));
    this.weights[this.reach] = envelope * (.91 + .09 * Math.sin(4.6 * t));
    this.weights[this.curl] = envelope * Math.sin(5.1 * t - .52) * .92;
  }

  destroy() {
    if (this.weights) [this.weights[this.reach], this.weights[this.curl]] = this.original;
    this.destroyed = true;
  }
}

class SculptEffect extends DiceSFX {
  async play() {
    const die = this.dicemesh;
    const index = die.morphTargetDictionary?.[this.constructor.target];
    if (die.notation?.type !== "d20" || Number(die.forcedResult) !== 20 || index == null || !die.parent) return false;
    this.index = index;
    this.weights = die.morphTargetInfluences;
    this.rest = this.weights[index];
    this.started = performance.now();
  }

  destroy() {
    if (this.weights) this.weights[this.index] = this.rest;
    this.destroyed = true;
  }
}

class MapleMelt extends SculptEffect {
  static id = "TideglassMapleMelt";
  static specialEffectName = "Waffle · Butter Melt";
  static target = "Melt";

  render() {
    const t = (performance.now() - this.started) / 1000;
    if (t >= 1.9) return this.destroy();
    const phase = Math.min(1, t / .82, (1.9-t) / .64);
    this.weights[this.index] = phase * phase * (3 - 2 * phase);
  }

}

class LuckyHop extends SculptEffect {
  static id = "TideglassLuckyHop";
  static specialEffectName = "Poop · Victory Bounce";
  static target = "Hop";

  async play() {
    if (await super.play() === false) return false;
    const panel = this.dicemesh.material.userData.luckyBadgePanel;
    if (panel) {
      try {
        const model = await loadLuckyFly();
        if (!this.dicemesh.parent || this.destroyed) return false;
        this.swarm = new LuckyFlies(this.dicemesh,panel,model);
      } catch (error) {
        console.warn("Lucky Number Two could not load its flies.",error);
      }
    }
    this.started = performance.now();
  }

  render() {
    const t = (performance.now() - this.started) / 1000;
    if (t >= 1.15) return this.destroy();
    const second = t > .69;
    const phase = second ? (t - .69) / .46 : t / .69;
    this.weights[this.index] = (second ? .40 : 1) * 4 * phase * (1 - phase);
    this.swarm?.update(t,this.weights[this.index]);
  }

  destroy() {
    this.swarm?.dispose();
    this.swarm = null;
    super.destroy();
  }
}

const crestEffects = new Map([
  ["poop-dice", LuckyHop],
  ["waffle-dice", MapleMelt],
  ["graham-dice", AbyssalReach],
  ["mechanus-dice", MendingLight],
  ["jacoby-dice", PsionicHand],
  ["ormin-dice", StormOakStrike], ["levina-dice", LevinaStrike], ["firedrake-dice", FiredrakeFlare],
]);

const fumbles = new Map([["poop-dice",PaperFumble],["waffle-dice",ButterSlip]]);

export function enableCrestEffect(id, system, dice3d) {
  const critical = crestEffects.get(id);
  if (!critical) return;
  const registered = new Set();
  system.on(DiceSystem.DICE_EVENT_TYPE.RESULT, ({ dice }) => {
    if (dice.notation?.type !== "d20") return;
    const value = Number(dice.forcedResult);
    const effectClass = value === 20 ? critical : (value === 1 ? fumbles.get(id) : null);
    if (!effectClass) return;
    // In DSN 5.1 the SFX registry initializes after diceSoNiceReady.
    if (!registered.has(effectClass)) {
      dice3d.addSFXMode(effectClass);
      registered.add(effectClass);
    }
    const effects = dice.specialEffects || [];
    if (!effects.some(effect => effect.specialEffect === effectClass.id)) {
      dice.specialEffects = [...effects, { specialEffect: effectClass.id, options: {} }];
    }
  });
}
