# Elder Scrolls Dice

Nine complete seven-piece dice sets in their own **elder-scrolls-dice** module for Foundry VTT 14 and Dice So Nice 6.4.6 or newer. This module is independent of Tideglass and Mass Effect Dice.

Version **1.1.0** gives each set its own numeral font, face arrangement, generated material and modeled rim details. Five Google Fonts and four original numeral fonts are embedded in the artwork. The enlarged d20 emblems and existing preset IDs are retained, and every set has its own automatic natural-20 effect.

![All nine dice sets](previews/Elder-Scrolls-Dice.jpg)

Each set contains a **d4, d6, d8, d10, percentile tens die, d12 and d20**. Read the d4 at its upper point. The percentile die shows 00–90. The d20 symbols are enlarged throughout the die; each natural-20 emblem is individually fitted to its triangular face with a clear “20” along the lower edge.

## Install

1. Open **Foundry Setup → Add-on Modules → Install Module** and paste this manifest URL:

   ```text
   https://raw.githubusercontent.com/enigma998/waffledice/main/install/elder-scrolls-dice/module.json
   ```

2. Open your world and enable **Dice So Nice!** and **Elder Scrolls Dice** in **Manage Modules**.
3. Open **Dice So Nice → Appearance**, select one of the sets below under **Dice Presets (Faces)** in the **Elder Scrolls Dice** group, and save. Choosing it globally applies the seven-piece set; die-specific tabs can mix sets.
4. Try `/r 1d20`, `/r 1d100`, or `/r 1d4 + 1d6 + 1d8 + 1d10 + 1d12 + 1d20`.

[Download the module ZIP](https://github.com/dreamsgon/waffledice/releases/download/elder-scrolls-v1.1.0/Elder-Scrolls-Dice.zip) for manual installation. Extract it into your Foundry user data **Data/modules** folder, with the manifest at `Data/modules/elder-scrolls-dice/module.json`.

[Download the editable source archive](https://github.com/dreamsgon/waffledice/releases/download/elder-scrolls-v1.1.0/Elder-Scrolls-Dice-Source.zip) for the nine Blender studios, artwork, build scripts, fonts and previews.

## Sets and natural 20s

| Preset name | Finish and sculpt | Natural 20 |
| --- | --- | --- |
| **Daedric · Mehrunes Dagon** | Fractured obsidian, jagged overlapping armor, swept horns, ember settings and slanted **Deadlands Cut** numerals. | The flame-and-sun emblem rises through a Deadlands eruption of embers. |
| **Sheogorath · Shivering Butterflies** | Marbled Mania/Dementia enamel, asymmetric gold scrollwork, raised butterfly wings and tilted **Almendra SC** numerals. | Eleven gold-and-violet butterflies emerge, flap independently and spiral away amid glimmering dust. |
| **Oblivion · Sigil Gate** | Pitted basalt, pointed arch ribs, gate buttresses, glowing sigil settings and gothic **Pirata One** numerals. | A fiery Oblivion gate opens with concentric portal ripples and drifting embers. |
| **Imperial Red · Ruby Throne** | Deep oxblood damask, paired sculpted laurel leaves, ruby corner stones and formal **Cinzel Decorative Bold** numerals. | The diamond-shaped Imperial dragon standard rises above a halo of sparks. |
| **Stormcloak · Bear of the North** | Woven blue wool, leather-bound straps, rectangular silver buckles, rivets and broad **Windhelm Iron** numerals. | The right-facing bear rises amid branching lightning and swirling snow. |
| **Morrowind · Vvardenfell Seal** | Ash-brown shell grain, overlapping chitin flanges, clustered turquoise settings and offset **Uncial Antiqua** numerals. | The triangular seal rises into an orbiting constellation. |
| **Molag Bal · Lord of Domination** | Hammered Coldharbour iron, bulky alternating chain links, soul-iron corner pieces and riveted **Coldharbour Links** numerals. | Six articulated chains rise around the tusked emblem and its curling tongue. |
| **Skyrim Nord · Atmoran Steel** | Frost-veined granite, two intertwined sculpted cables, ice corner stones and **Metamorphous** numerals. | Three expanding Voice shockwaves scatter ice shards around the Nord dragon-head icon. |
| **Dragons · Dovahfire** | Dark green scales, two overlapping rows of bronze rim scales, swept horns and claw-terminal **Dovah Claw** numerals. | The dragon-lair head rises and breathes a three-dimensional stream of flame sparks and expanding heat rings. |

![Sheogorath's butterfly effect in the DSN renderer](previews/Sheogorath-butterflies.webp)

![All nine natural-20 effects, captured in the DSN renderer](previews/Natural-20-effects.webp)

## Typography and sculpting

Each family uses a different font and its own numeral alignment, ornament spacing, material roughness and border geometry. Sixes and nines have orientation bars, and percentile dice retain 00–90. Fonts are baked into the models, so no web-font connection is needed during a roll. The bundled TTFs and original licenses are documented in [font credits](../../elder-scrolls-dice/fonts/README.md).

![Nine numeral styles](previews/Typography.jpg)

Rim details are actual mesh geometry: horns, armor plates, butterfly wings, scrolls, pointed arches, laurel leaves, buckles, shell plates, chain links, braided cables and dragon scales. They are authored in `source/sculpt_details.py`. The nine material textures were produced with the built-in Image Gen tool, then baked into the color, normal and surface maps; their selected sources and exact prompts are in the source archive’s `art/materials/` folder.

## Colors and effects

Open the gear beside **Dice Presets (Faces)**. **Color source** offers **Original artwork**, **Dice So Nice appearance colors**, and **Colors below**. The three pickers change the enamel/stone, numerals and metal binding. Set DSN's global Theme to Custom to choose native appearance colors individually. Successive players' palettes are isolated in DSN's material cache.

The **Natural 20 effect** checkbox controls automatic effects for that preset. Effects trigger only for its d20 showing 20; percentile 20s and ordinary d20 results do not trigger them. Each rolled die owns and cleans up its animation.

## Editable source and rebuild

The nine `.blend` files in the source archive contain their seven modeled dice, packed texture maps, lighting and camera. `art/` contains the numbered atlases, surface maps, emission maps and normals. `source/` contains the surface painter, verified geometry reference, builder and validation harnesses. The nine reference-based emblems were created with the **built-in Image Gen tool** and are embedded in the dice and used by the crest effects. Their transparent source images and exact prompts are in `art/imagegen/`; their actual game references and source links are documented in [the symbol references](art/references/README.md).

From the Dice workspace, with Python, NumPy, Pillow, OpenCV, FontTools, the bundled fonts, Blender LTS, Node, Playwright and Chrome available:

```powershell
python 'Elder Scrolls Dice/source/build_custom_fonts.py'
python 'Elder Scrolls Dice/source/artwork.py'
blender --background --factory-startup --python 'Elder Scrolls Dice/source/build_blender.py'
python 'Elder Scrolls Dice/source/verify_models.py' 'C:/Users/crime/AppData/Local/FoundryVTT/Data/modules/dice-so-nice'
node 'Elder Scrolls Dice/source/verify_runtime.cjs'
python 'Elder Scrolls Dice/source/make_previews.py'
python 'Elder Scrolls Dice/source/make_effect_previews.py'
python 'skills/dice-so-nice/scripts/package_module.py' 'Elder Scrolls Dice/elder-scrolls-dice' 'Elder Scrolls Dice/Elder-Scrolls-Dice.zip'
```

The builder accepts theme IDs after `--`, such as `-- sheogorath molag-bal`, to rebuild selected sets. `DSN_PATH` and `PLAYWRIGHT_PATH` can override the harness's local defaults. Source artwork and runtime theme data regenerate together. A portable Blender LTS was used because the live Blender MCP connection was offline.

For a d20-only revision, bake with `artwork.py --dice d20` and run the Blender builder with `-- --d20-only`. The latter updates the authoring studios and exports only the nine d20 runtime models. `verify_d20_layouts.py` checks the imported symbol silhouettes against the face border and result numerals.

## Verification

Verified against the installed **Dice So Nice 6.4.6** code and Three.js renderer, targeting the installed **Foundry 14.371**. This was a renderer-harness verification, **not a live Foundry world roll**.

- 63 self-contained, centered, Y-up, single-mesh GLBs with embedded artwork and surface maps.
- 630 mapped faces and 3,555 forced-result rotations checked against installed DSN shape tables.
- 252 palette renders across all seven die types and all nine sets, including successive players with different native colors.
- Nine automatic natural-20 effects checked for visible output, duplicate prevention, off-result and percentile guards, disabled effects, simultaneous rolls, interrupted rolls and pixel-identical cleanup.
- All nine effects are recorded in individual animations and a combined gallery. Raw validation results and the runtime contact sheet are in `previews/`.
- All 630 numbered faces are checked for clear, in-bounds numerals and emblems, including the orientation bars. Exported materials identify the correct font, texture and one of nine distinct sculpt recipes.

Unofficial Elder Scrolls fan project; not affiliated with or endorsed by Bethesda or ZeniMax. Elder Scrolls names and setting references belong to their respective owners. AI tools assisted with the original artwork, procedural modeling and module code.

The fan-art emblems follow the [actual game-symbol references](art/references/README.md). They are material interpretations of those symbols, with additional butterflies for Sheogorath.
