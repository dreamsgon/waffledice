import { DiceSystem } from "../dice-so-nice/api.js";
import { enableCrestEffect } from "./critical-effects.js";
import { installCompletePresets } from "./complete-presets.js";

const sets = new Map([
  ["poop-dice", { name: "Poop · Lucky Number Two", folder: "models/poop", body: "#784733", ink: "#fff3cf", edge: "#71c8b7" }],
  ["waffle-dice", { name: "Waffle · Maple Breakfast", folder: "models/waffle", body: "#dc9448", ink: "#492011", edge: "#aa4e16" }],
  ["graham-dice", { name: "Graham · The Briny Deep", folder: "models/graham", body: "#4d2959", ink: "#fff0d3", edge: "#d9a952" }],
  ["tideglass-dice", { name: "Tideglass", folder: "models", body: "#09616d", ink: "#fff4cf", edge: "#b89c65" }],
  ["voiceglass-dice", { name: "Voiceglass · ChatGPT", folder: "models/voiceglass", body: "#538dff", ink: "#101d32", edge: "#384954" }],
  ["kiln-dice", { name: "Kiln · Claude", folder: "models/kiln", body: "#a74732", ink: "#ffeac3", edge: "#b6744b" }],
  ["levina-dice", { name: "Levina · Stormscale", folder: "models/levina", body: "#20458b", ink: "#ffe2a4", edge: "#cea15b" }],
  ["firedrake-dice", { name: "Firedrake · Red Dragon", folder: "models/firedrake", body: "#92212a", ink: "#ffe4ab", edge: "#ed9a51" }],
  ["mechanus-dice", { name: "Mechanus · Aegis of Mending", folder: "models/mechanus", body: "#223952", ink: "#eaebdf", edge: "#dcad61" }],
  ["jacoby-dice", { name: "Dr. Jacoby · Psionic Hand", folder: "models/jacoby", body: "#53326f", ink: "#f5ebfb", edge: "#d2a767" }],
  ["ormin-dice", { name: "Ormin · Stormbough", folder: "models/ormin", body: "#435636", ink: "#fdf0ca", edge: "#ac7d48" }],
]);
const colorParser = document.createElement("canvas").getContext("2d");
const collectionGroup = "Dreamsgon Dice";
installCompletePresets(sets);

function resolveColor(value, sample, fallback) {
  const selected = Array.isArray(value) ? value[Math.floor(sample * value.length)] : value;
  if (typeof selected !== "string" || !CSS.supports("color", selected)) return fallback;
  // DSN themes can contain named CSS colors as well as hex strings.
  colorParser.fillStyle = fallback;
  colorParser.fillStyle = selected;
  return colorParser.fillStyle;
}

function includeAppearanceInCache(factory) {
  // In 5.1.x, imported GLBs are cached by systemSettings only. Include the
  // resolved palette in that key so two players rolling a d20 keep their colors.
  const resolve = factory.getAppearanceForDice;
  factory.getAppearanceForDice = function (...args) {
    const appearance = resolve.apply(this, args);
    const defaults = sets.get(appearance.system);
    if (!defaults || appearance.systemSettings?.palette !== "appearance") return appearance;
    const sample = Math.random();
    return {
      ...appearance,
      systemSettings: {
        ...appearance.systemSettings,
        surfaceColor: resolveColor(appearance.background, sample, defaults.body),
        engravingColor: resolveColor(appearance.foreground, sample, defaults.ink),
        frameColor: resolveColor(appearance.edge || appearance.outline, sample, defaults.edge),
      },
    };
  };
}

function applyPalette(shader, material, dieType, appearance) {
  const settings = appearance.systemSettings;
  if (settings.faceOrder === "reversed" && material.userData.kilnFaceCells) {
    // The d20 uses identically oriented islands. Move both its artwork and
    // surface masks together while DSN retains the original roll geometry.
    shader.uniforms.kilnFaceCells = { value: material.userData.kilnFaceCells };
    shader.uniforms.kilnCellSize = { value: material.userData.kilnCellSize };
    shader.vertexShader = `uniform vec4 kilnFaceCells; uniform float kilnCellSize;
      ${shader.vertexShader}`.replace("#include <uv_vertex>", `
      #include <uv_vertex>
      #ifdef USE_MAP
        vec2 cell = floor(vMapUv / kilnCellSize);
        vec2 shift = (kilnFaceCells.zw - kilnFaceCells.xy) * kilnCellSize;
        if (all(equal(cell, kilnFaceCells.zw))) shift *= -1.0;
        else if (!all(equal(cell, kilnFaceCells.xy))) shift = vec2(0.0);
        vMapUv += shift;
        #ifdef USE_EMISSIVEMAP
          vEmissiveMapUv += shift;
        #endif
        #ifdef USE_METALNESSMAP
          vMetalnessMapUv += shift;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv += shift;
        #endif
      #endif
    `);
  }
  if (settings.palette === "studio" || !settings.palette || !material.metalnessMap) return;
  const defaults = sets.get(appearance.system);
  for (const [uniform, value, fallback] of [
    ["diceSurfaceTint", settings.surfaceColor, defaults.body],
    ["diceInkTint", settings.engravingColor, defaults.ink],
    ["diceFrameTint", settings.frameColor, defaults.edge],
  ]) {
    shader.uniforms[uniform] = { value: material.color.clone().set(resolveColor(value, 0, fallback)) };
  }
  shader.fragmentShader = `
    uniform vec3 diceSurfaceTint;
    uniform vec3 diceInkTint;
    uniform vec3 diceFrameTint;
    ${shader.fragmentShader}
  `.replace("#include <map_fragment>", `
    #include <map_fragment>
    #if defined(USE_MAP) && defined(USE_METALNESSMAP)
      vec3 regions = texture2D(metalnessMap, vMetalnessMapUv).rgb;
      float frame = clamp((regions.b * 255.0 - 32.0) / 160.0, 0.0, 1.0);
      float lightness = sqrt(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
      vec3 body = diceSurfaceTint * (0.18 + 1.05 * lightness);
      body += vec3(0.20 * pow(lightness, 3.0));
      vec3 tinted = mix(mix(body, diceFrameTint, frame), diceInkTint, regions.r);
      float emblem = clamp((regions.g * 255.0 - 105.0) / 119.0, 0.0, 1.0);
      diffuseColor.rgb = mix(tinted, diffuseColor.rgb, emblem);
    #endif
  `);
}

// Run after all registered material callbacks, including Dice Addiction's
// Jelly and emission callbacks. These meshes already carry painted lighting.
class BakedDiceSystem extends DiceSystem {
  beforeShaderCompile(shader, material) {
    super.beforeShaderCompile(shader, material);
    if (!material.map) return;
    const externalGlow = Boolean(material.userData.diceAddictionEmission || material.userData.diceAddictionMaterial);
    // The RGB surface map combines ink, roughness and trim. Give roughness a
    // floor after sampling so bright tray lights make broad, soft highlights.
    shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", `
      #include <roughnessmap_fragment>
      roughnessFactor = max(roughnessFactor, 0.38);
    `);
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
      float studioKey = max(dot(normal, normalize(vec3(-0.45, 0.65, 0.80))), 0.0);
      vec3 studioFill = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(0.85)) * (0.65 + 0.55 * studioKey);
      vec3 trayLight = clamp(outgoingLight - totalEmissiveRadiance, vec3(0.0),
                             diffuseColor.rgb * 1.55 + vec3(0.06));
      outgoingLight = mix(trayLight, studioFill, 0.52)
                    + ${externalGlow ? "vec3(0.0)" : "totalEmissiveRadiance"};
      #include <opaque_fragment>
    `);
    if (externalGlow && shader.uniforms.globalBloom) {
      // DSN's compositor adds this buffer to the regular render. Only effect
      // meshes need to illuminate the tray; the baked body occludes the glow.
      const end = shader.fragmentShader.lastIndexOf("}");
      shader.fragmentShader = shader.fragmentShader.slice(0,end) +
        "if (globalBloom > 0.5) gl_FragColor.rgb = vec3(0.0);\n" + shader.fragmentShader.slice(end);
    }
    material.userData.shaderCacheKey = DiceSystem.generateHash(shader.fragmentShader + shader.vertexShader);
  }
}

function sapphireGlints(shader) {
  // Facets are fixed in UV space. Their polished surfaces catch the moving
  // half-vector of the table light and camera as DSN rotates the die.
  shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
    #if NUM_DIR_LIGHTS > 0 && defined(USE_NORMALMAP) && defined(USE_ROUGHNESSMAP)
      float flake = 1.0 - smoothstep(0.10, 0.33, texture2D(roughnessMap, vRoughnessMapUv).g);
      vec3 eye = isOrthographic ? vec3(0.0,0.0,1.0) : normalize(vViewPosition);
      vec3 halfway = normalize(directionalLights[0].direction + eye);
      float alignment = max(dot(normal, halfway), 0.0);
      vec3 flash = vec3(0.15,0.45,1.0) * pow(alignment, 32.0)
                 + vec3(0.83,0.95,1.0) * pow(alignment, 130.0);
      outgoingLight += flake * flash * directionalLights[0].color;
    #endif
    #include <opaque_fragment>
  `);
}

Hooks.once("diceSoNiceReady", (dice3d) => {
  includeAppearanceInCache(dice3d.DiceFactory);
  for (const [id, set] of sets) {
    const texture = "tideglass-finish-" + id;
    const title = set.name + " finish";
    dice3d.addTexture(texture, {
      name: collectionGroup + " · " + title, composite: "multiply", source: `modules/tideglass-dice/textures/${id}.webp`,
    }).then(() => dice3d.addColorset({
      name: texture, description: title, category: collectionGroup,
      background: set.body, foreground: set.ink, edge: set.edge, texture, material: "plastic",
    }));
    const label = (id === "graham-dice" ? "★ Complete set · " : "Complete set · ") + set.name;
    const system = new BakedDiceSystem(id, label, "default", collectionGroup);
    system.addSettingSelect({
      id: "palette", name: "Color source", defaultValue: "studio",
      options: { studio: "Original artwork", appearance: "Dice So Nice appearance colors", custom: "Colors below" },
    });
    system.addSettingColor({ id: "surfaceColor", name: "Texture color", defaultValue: set.body });
    system.addSettingColor({ id: "engravingColor", name: "Numerals and signature", defaultValue: set.ink });
    system.addSettingColor({ id: "frameColor", name: "Frame and accents", defaultValue: set.edge });
    if (id === "kiln-dice") {
      system.addSettingSelect({
        id: "faceOrder", name: "D20 face order", defaultValue: "normal",
        options: { normal: "1 · Starburst / 20 · Claw’d", reversed: "1 · Claw’d / 20 · Starburst" },
      });
    }
    system.registerProcessMaterialCallback((type, material, appearance) => {
      const tinted = appearance.systemSettings.palette !== "studio";
      const reversed = material.userData.kilnFaceCells && appearance.systemSettings.faceOrder === "reversed";
      material.customProgramCacheKey = () => `tideglass-1.4-${id}-${tinted}-${Boolean(reversed)}`;
    });
    system.registerBeforeShaderCompileCallback(applyPalette);
    if (id === "levina-dice") system.registerBeforeShaderCompileCallback(sapphireGlints);
    enableCrestEffect(id, system, dice3d);
    dice3d.addSystem(system);
    for (const type of ["d4", "d6", "d8", "d10", "d100", "d12", "d20"]) {
      dice3d.addDicePreset({ type, system: id, modelFile: `modules/tideglass-dice/${set.folder}/${type}.glb` });
    }
  }

  // Native face-only d20s work with DSN's normal dice colors and textures.
  const claw = "modules/tideglass-dice/faces/clawd.png";
  const star = "modules/tideglass-dice/faces/claude-star.png";
  for (const [id, name, low, high] of [
    ["claude-marks", "Claude faces · Star 1 / Claw’d 20", star, claw],
    ["claude-marks-reversed", "Claude faces · Claw’d 1 / Star 20", claw, star],
    ["clawd-only", "Claude faces · Claw’d 20 only", "1", claw],
    ["claude-star-only", "Claude faces · Star 1 only", star, "20"],
  ]) {
    dice3d.addSystem(new DiceSystem(id, "D20 face · " + name, "default", collectionGroup));
    const labels = Array.from({ length: 20 }, (_, i) => String(i + 1));
    labels[0] = low;
    labels[19] = high;
    dice3d.addDicePreset({ type: "d20", system: id, labels });
  }
});
