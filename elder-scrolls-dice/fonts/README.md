# Dice typography

All numeral artwork is baked into the dice models, so playing needs no web-font connection or font installation. The font files are included for editing and reuse under their accompanying licenses. The four original fonts contain Arabic numerals 0–9 and a space; they are numeral display fonts, not complete text fonts.

| Dice | Font | Source and license |
| --- | --- | --- |
| Daedric / Dagon | Deadlands Cut | Original slanted, forge-cut numeral outlines; MIT, in `custom/LICENSE.txt`. |
| Sheogorath | Almendra SC | [Google Fonts](https://fonts.google.com/specimen/Almendra+SC); original OFL license in `almendrasc/OFL.txt`. |
| Oblivion | Pirata One | [Google Fonts](https://fonts.google.com/specimen/Pirata+One); original OFL license in `pirataone/OFL.txt`. |
| Imperial Red | Cinzel Decorative Bold | [Google Fonts](https://fonts.google.com/specimen/Cinzel+Decorative); original OFL license in `cinzeldecorative/OFL.txt`. |
| Stormcloak | Windhelm Iron | Original broad, angular, slab-ended numerals; MIT. |
| Morrowind | Uncial Antiqua | [Google Fonts](https://fonts.google.com/specimen/Uncial+Antiqua); original OFL license in `uncialantiqua/OFL.txt`. |
| Molag Bal | Coldharbour Links | Original condensed, riveted numeral outlines; MIT. |
| Skyrim Nord | Metamorphous | [Google Fonts](https://fonts.google.com/specimen/Metamorphous); original OFL license in `metamorphous/OFL.txt`. |
| Dragons | Dovah Claw | Original curved, claw-terminal numerals; MIT. |

The Google fonts were obtained from the [Google Fonts source repository](https://github.com/google/fonts/tree/main/ofl). None of those fonts was modified. `source/build_custom_fonts.py` constructs the four original TTFs from authored paths. `source/typography.py` lays out the actual result values, adds orientation bars to 6 and 9, and renders the faces.
