# Screen effects of EmuShell

These files are copies of `web/display.js`, `web/effect-shaders.js`, `web/fsr-shader.js`, `web/fsr-body.js`, `web/fxaa-body.js`, `web/picture-size.js` of EmuShell (emupedia-shell.git), at its commit `ecef52f`.
They are not edited here: `node scripts/copy-emushell-effects.mjs` copies them again. `assets/js/screeneffect.js` loads them (import()) when an effect is chosen.
The effects of SameBoy (CRT, Flat CRT, LCD, Monochrome LCD) are under SameBoy's licence, the Expat licence, as the header of `effect-shaders.js` says.
