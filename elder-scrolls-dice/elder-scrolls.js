import { DiceSystem } from "../dice-so-nice/api.js";
import { themes } from "./themes.js";
import { makeEffect } from "./effects.js";

const sets = new Map(themes.map(theme => [`tes-${theme.id}`, theme]));
const parser = document.createElement("canvas").getContext("2d");
function color(value, fallback, sample = 0) {
  if (Array.isArray(value)) value = value[Math.min(value.length - 1, Math.floor(sample * value.length))];
  if (typeof value !== "string" || !CSS.supports("color", value)) return fallback;
  parser.fillStyle = fallback;
  parser.fillStyle = value;
  return parser.fillStyle;
}

function palette(shader, material, type, appearance) {
  const settings = appearance.systemSettings ?? {};
  if (!settings.palette || settings.palette === "studio" || !material.metalnessMap) return;
  const theme = sets.get(appearance.system);
  for (const [key, chosen, fallback] of [
    ["tesBody", settings.bodyColor, theme.body],
    ["tesInk", settings.inkColor, theme.ink],
    ["tesEdge", settings.edgeColor, theme.edge],
  ]) shader.uniforms[key] = { value: material.color.clone().set(color(chosen, fallback)) };
  shader.fragmentShader = `uniform vec3 tesBody; uniform vec3 tesInk; uniform vec3 tesEdge;\n${shader.fragmentShader}`
    .replace("#include <map_fragment>", `
      #include <map_fragment>
      #if defined(USE_MAP) && defined(USE_METALNESSMAP)
        vec3 regions = texture2D(metalnessMap, vMetalnessMapUv).rgb;
        float trim = clamp((regions.b * 255.0 - 142.0) / 64.0, 0.0, 1.0);
        float lightness = sqrt(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
        vec3 enamel = tesBody * (0.32 + 0.95 * lightness);
        vec3 tinted = mix(mix(enamel, tesEdge, trim), tesInk, regions.r);
        diffuseColor.rgb = mix(tinted, diffuseColor.rgb, step(0.88, regions.g));
      #endif
    `);
}

Hooks.once("diceSoNiceReady", dice3d => {
  // Imported-model caches use systemSettings. Resolve appearance colors into
  // that key so consecutive players cannot inherit one another's palette.
  const factory = dice3d.DiceFactory;
  const original = factory.getAppearanceForDice;
  factory.getAppearanceForDice = function (...args) {
    const appearance = original.apply(this, args);
    const theme = sets.get(appearance.system);
    if (!theme || appearance.systemSettings?.palette !== "appearance") return appearance;
    const sample = Math.random();
    const global = args[0]?.global ?? {};
    const scoped = args[0]?.[args[1]] ?? global;
    return { ...appearance, systemSettings: { ...appearance.systemSettings,
      bodyColor: color(appearance.background, theme.body, sample),
      inkColor: color(appearance.foreground, theme.ink, sample),
      edgeColor: color(appearance.edge ?? scoped.edgeColor ?? global.edgeColor, theme.edge, sample),
    }};
  };

  for (const theme of themes) {
    const id = `tes-${theme.id}`;
    const system = new DiceSystem(id, theme.name, "default", "Elder Scrolls Dice");
    system.addSettingSelect({id:"palette",name:"Color source",defaultValue:"studio",
      options:{studio:"Original artwork",appearance:"Dice So Nice appearance colors",custom:"Colors below"}});
    system.addSettingColor({id:"bodyColor",name:"Enamel / stone",defaultValue:theme.body});
    system.addSettingColor({id:"inkColor",name:"Numerals",defaultValue:theme.ink});
    system.addSettingColor({id:"edgeColor",name:"Metal binding",defaultValue:theme.edge});
    system.addSettingBoolean({id:"criticalEffect",name:"Natural 20 effect",defaultValue:true});
    system.registerProcessMaterialCallback((type, material, appearance) => {
      material.customProgramCacheKey = () => `tes-1-${id}-${appearance.systemSettings?.palette ?? "studio"}`;
    });
    system.registerBeforeShaderCompileCallback(palette);
    const Effect = makeEffect(theme);
    let registered = false;
    system.on(DiceSystem.DICE_EVENT_TYPE.RESULT, ({dice}) => {
      if (dice.userData.system !== id || dice.notation?.type !== "d20" || Number(dice.forcedResult) !== 20) return;
      if (dice.material.userData.appearance?.systemSettings?.criticalEffect === false) return;
      if (!registered) { dice3d.addSFXMode(Effect); registered = true; }
      const effects = dice.specialEffects ?? [];
      if (!effects.some(effect => effect.specialEffect === Effect.id))
        dice.specialEffects = [...effects, { specialEffect: Effect.id, options: {} }];
    });
    dice3d.addSystem(system);
    for (const type of ["d4","d6","d8","d10","d100","d12","d20"])
      dice3d.addDicePreset({type,system:id,modelFile:`modules/elder-scrolls-dice/models/${theme.id}/${type}.glb`});
  }
});
