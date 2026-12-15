// Copies the screen effects of EmuShell (emupedia-shell.git) into EmuOS: the display that draws an effect from a canvas, and the shaders of the 21 effects. They are ES
// modules that need nothing else, and EmuOS loads them with import() only when an effect is chosen (assets/js/screeneffect.js).
//   assets/js/emushell/display.js          the display: a WebGL 2 canvas that copies a source canvas on every frame and draws an effect from it
//   assets/js/emushell/effect-shaders.js   the 21 effects (SameBoy's CRT, Flat CRT, LCD and Monochrome LCD among them) as fragment shaders
//   assets/js/emushell/fsr-shader.js, fsr-body.js, fxaa-body.js, picture-size.js   what those two read
//   assets/js/emushell/SOURCE.md           where they come from: the commit of EmuShell they were copied at
// The files are copied as they are, so that a later copy shows what EmuShell changed in them; they are not edited here.
// Run: node scripts/copy-emushell-effects.mjs [path of emupedia-shell.git]   (default: the folder next to the EmuOS repository)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shell = path.resolve(process.argv[2] || path.join(emuos, '../../../emupedia-shell.git'));
const target = path.join(emuos, 'assets/js/emushell');
const FILES = ['display.js', 'effect-shaders.js', 'fsr-shader.js', 'fsr-body.js', 'fxaa-body.js', 'picture-size.js'];

if (!fs.existsSync(path.join(shell, 'web/display.js'))) {
	throw new Error('no EmuShell at ' + shell + ' (give the folder of emupedia-shell.git)');
}

const commit = execFileSync('git', ['-C', shell, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
const dirty = execFileSync('git', ['-C', shell, 'status', '--porcelain', '--', ...FILES.map((file) => 'web/' + file)], { encoding: 'utf8' }).trim();

if (dirty) {
	console.warn('warning: these files have changes that are not committed in EmuShell:\n' + dirty);
}

fs.mkdirSync(target, { recursive: true });

for (const file of FILES) {
	fs.copyFileSync(path.join(shell, 'web', file), path.join(target, file));
}

fs.writeFileSync(path.join(target, 'SOURCE.md'), [
	'# Screen effects of EmuShell',
	'',
	'These files are copies of `web/' + FILES.join('`, `web/') + '` of EmuShell (emupedia-shell.git), at its commit `' + commit + '`.',
	'They are not edited here: `node scripts/copy-emushell-effects.mjs` copies them again. `assets/js/screeneffect.js` loads them (import()) when an effect is chosen.',
	'The effects of SameBoy (CRT, Flat CRT, LCD, Monochrome LCD) are under SameBoy\'s licence, the Expat licence, as the header of `effect-shaders.js` says.',
	''
].join('\n'));

console.log('copied', FILES.length, 'files from EmuShell at', commit, 'into', target);
