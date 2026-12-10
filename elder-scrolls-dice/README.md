# Elder Scrolls Dice

Nine complete seven-piece Elder Scrolls fan-art sets for **Foundry VTT 14** and **Dice So Nice 6.4.6+**.

Enable both modules, then open **Dice So Nice → Appearance → Dice Presets (Faces)**. The **Elder Scrolls Dice** group contains:

- Daedric · Mehrunes Dagon
- Sheogorath · Shivering Butterflies
- Oblivion · Sigil Gate
- Imperial Red · Ruby Throne
- Stormcloak · Bear of the North
- Morrowind · Vvardenfell Seal
- Molag Bal · Lord of Domination
- Skyrim Nord · Atmoran Steel
- Dragons · Dovahfire

Each includes d4, d6, d8, d10, percentile tens, d12 and d20. Read d4 results at the upper point. Every natural 20 keeps its number and plays a matching automatic effect; Sheogorath releases eleven fluttering butterflies.

Version 1.1.0 gives each set a distinct sculpted border, material texture, face arrangement and numeral font. Five Google Fonts and four original numeral fonts are baked into the models. The enlarged symbols and existing preset IDs are retained. See [font credits and licenses](fonts/README.md).

The emblems use Image Gen artwork based on actual game-symbol references, including the Imperial dragon, Stormcloak bear profile, Morrowind triangular seal, Oblivion gate mark and Daedric Prince emblems. Imperial Red uses deep oxblood enamel with gold metal.

The preset gear offers the original artwork, native DSN appearance colors, or custom enamel, numeral and binding colors. Its **Natural 20 effect** checkbox disables the automatic animation for that preset. The module uses its own assets and does not require Tideglass or Mass Effect Dice.

Install in **Foundry Setup → Add-on Modules → Install Module** using this manifest:

```text
https://raw.githubusercontent.com/enigma998/waffledice/main/install/elder-scrolls-dice/module.json
```

Manual install: extract the ZIP into Foundry's `Data/modules` so this file sits beside `Data/modules/elder-scrolls-dice/module.json`.

Validated with the installed DSN 6.4.6 renderer and shape tables for Foundry 14.371; no live world roll was performed. [The source archive](https://github.com/dreamsgon/waffledice/releases/download/elder-scrolls-v1.1.0/Elder-Scrolls-Dice-Source.zip) contains nine editable Blender studios, artwork, build scripts and previews.

Unofficial fan project, not endorsed by Bethesda or ZeniMax. Elder Scrolls names and setting references belong to their respective owners. AI tools assisted with original procedural artwork, modeling and code.
